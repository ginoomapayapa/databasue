import time
from robot.api.deco import keyword


class QueryTimer:
    def __init__(self):
        self._start = None

    @keyword("Start Query Timer")
    def start_query_timer(self):
        self._start = time.perf_counter()

    @keyword("Stop Query Timer")
    def stop_query_timer(self) -> float:
        if self._start is None:
            raise RuntimeError("Query timer was not started.")
        elapsed = round(time.perf_counter() - self._start, 3)
        self._start = None
        return elapsed