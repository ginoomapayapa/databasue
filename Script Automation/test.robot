*** Settings ***
Library           SeleniumLibrary
Library           QueryTimer.py
Library           Collections

*** Variables ***
${URL}              https://exterior-shredding-finisher.ngrok-free.dev/
${VISIT_BTN}        xpath://button[normalize-space()='Visit Site']
${SEARCH_INPUT}     xpath://input[contains(@placeholder, 'Search by title, author, ISBN, subject, or BibNum')]
${SEARCH_BUTTON}    xpath://button[normalize-space()='Search Catalog']
${SEARCH_TERM}      science
${BACKEND_ERR_LOC}  xpath://*[contains(normalize-space(), 'Backend Connection Required')]
${QUERYING_LOC}     xpath://*[contains(normalize-space(), 'Querying')]
${FAILED_LOC}       xpath://*[contains(translate(normalize-space(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), 'request failed')]
${RESULTS_LOC}      xpath://*[contains(normalize-space(), 'Showing') and contains(normalize-space(), 'records')]
${MAX_RETRIES}      ${2}
${TIMEOUT}          60s
${POLL_INTERVAL}    0.2s

*** Test Cases ***
Search Catalog And Measure Query Time
    Open Browser    ${URL}    chrome
    ${has_interstitial}=    Run Keyword And Return Status
    ...    Wait Until Element Is Visible    ${VISIT_BTN}    timeout=10s
    IF    ${has_interstitial}
        Click Element    ${VISIT_BTN}
    END

    ${refreshes}=    Submit Search With Backend Recovery
    Set Test Message    Page refreshes after backend error: ${refreshes}    append=True

    ${outcome}=    Set Variable    TIMED_OUT
    ${detail}=     Set Variable    Neither results nor 'request failed' appeared before ${TIMEOUT}
    ${elapsed}=    Set Variable    ${0}
    ${started}=    Set Variable    ${FALSE}

    ${querying_seen}=    Run Keyword And Return Status
    ...    Wait Until Element Is Visible    ${QUERYING_LOC}    timeout=5s
    Log    Querying indicator seen before race check: ${querying_seen}    console=yes
    IF    ${querying_seen}
        Start Query Timer
        ${started}=    Set Variable    ${TRUE}
    END

    TRY
        ${already_done}=    Check Results Or Failure Now
        IF    '${already_done}' != 'NONE'
            IF    not ${started}
                Start Query Timer
                ${started}=    Set Variable    ${TRUE}
            END
            ${outcome}=    Set Variable    ${already_done}
        ELSE
            IF    not ${started}
                Start Query Timer
                ${started}=    Set Variable    ${TRUE}
            END
            ${outcome}=    Wait For Results Or Failure    ${TIMEOUT}    ${POLL_INTERVAL}
        END
    FINALLY
        IF    ${started}
            ${elapsed}=    Stop Query Timer
        END
    END

    IF    '${outcome}' == 'RESULTS'
        ${detail}=    Wait Until Keyword Succeeds    5s    0.2s    Get Fresh Text    ${RESULTS_LOC}
        ${status}=    Set Variable    PASSED
    ELSE IF    '${outcome}' == 'FAILED'
        ${detail}=    Wait Until Keyword Succeeds    5s    0.2s    Get Fresh Text    ${FAILED_LOC}
        ${status}=    Set Variable    FAILED
    ELSE
        ${status}=    Set Variable    TIMED_OUT
    END

    Set Test Message    Query ${status} in ${elapsed}s | ${detail}    append=True
    Log    Query ${status} in ${elapsed}s: ${detail}    console=yes

    ${result}=    Create Dictionary
    ...    status=${status}
    ...    elapsed_s=${elapsed}
    ...    detail=${detail}
    ...    refreshes=${refreshes}
    Set Test Variable    ${QUERY_METRICS}    ${result}

    Should Be Equal    ${status}    PASSED    msg=Query ${status} after ${elapsed}s: ${detail}

    [Teardown]    Close All Browsers

*** Keywords ***
Submit Search With Backend Recovery
    FOR    ${attempt}    IN RANGE    ${MAX_RETRIES + 1}
        Wait Until Element Is Visible    ${SEARCH_INPUT}    timeout=10s
        Input Text    ${SEARCH_INPUT}    ${SEARCH_TERM}
        Wait Until Element Is Enabled    ${SEARCH_BUTTON}    timeout=10s
        Click Button    ${SEARCH_BUTTON}

        ${backend_down}=    Run Keyword And Return Status
        ...    Wait Until Element Is Visible    ${BACKEND_ERR_LOC}    timeout=3s

        IF    not ${backend_down}
            RETURN    ${attempt}
        END

        Log    Backend Connection Required seen after search (attempt ${attempt + 1}); refreshing page.    console=yes
        Reload Page
    END

    Fail    Backend Connection Required persisted after ${MAX_RETRIES} refresh(es).

Check Results Or Failure Now
    ${results_visible}=    Run Keyword And Return Status    Element Should Be Visible    ${RESULTS_LOC}
    IF    ${results_visible}
        RETURN    RESULTS
    END

    ${failed_visible}=    Run Keyword And Return Status    Element Should Be Visible    ${FAILED_LOC}
    IF    ${failed_visible}
        RETURN    FAILED
    END

    RETURN    NONE

Wait For Results Or Failure
    [Arguments]    ${timeout}    ${interval}
    ${deadline}=    Evaluate    __import__('time').monotonic() + float('${timeout}'.rstrip('s'))
    WHILE    True
        ${results_visible}=    Run Keyword And Return Status    Element Should Be Visible    ${RESULTS_LOC}
        IF    ${results_visible}
            RETURN    RESULTS
        END

        ${failed_visible}=    Run Keyword And Return Status    Element Should Be Visible    ${FAILED_LOC}
        IF    ${failed_visible}
            RETURN    FAILED
        END

        ${now}=    Evaluate    __import__('time').monotonic()
        IF    ${now} >= ${deadline}
            RETURN    TIMED_OUT
        END

        Sleep    ${interval}
    END

Get Fresh Text
    [Arguments]    ${locator}
    Wait Until Element Is Visible    ${locator}    timeout=2s
    ${text}=    Get Text    ${locator}
    Should Not Be Empty    ${text}
    RETURN    ${text}