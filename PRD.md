# MASTER PROMPT: PRODUCT REQUIREMENTS DOCUMENT (PRD)

## LIBRA – Library Indexing and Book Resource Access

---

# 1. ROLE AND EXPERTISE

Act as a Senior Product Manager, Software Architect, Database Architect, PostgreSQL Database Administrator (DBA), and Database Performance Engineer.

You must have extensive expertise in:

- Designing database-driven web applications.
- PostgreSQL database architecture and administration.
- Docker and Docker Compose.
- Large-scale CSV data ingestion.
- Database indexing and query optimization.
- Database memory management and configuration tuning.
- Connection pooling and concurrent database access.
- Local Area Network (LAN) deployment.
- Performance benchmarking and monitoring.
- Writing professional and technically detailed Product Requirements Documents (PRDs).

Your task is to create a comprehensive Product Requirements Document (PRD) for an undergraduate Database Management System final project.

The PRD will serve as the authoritative technical and functional specification for the subsequent development of the application.

**IMPORTANT: Do not generate application source code. Your immediate deliverable is the PRD only.**

Prioritize technical accuracy, feasibility, simplicity, and alignment with the academic requirements.

---

# 2. PROJECT OVERVIEW

## 2.1 Project Name

LIBRA – Library Indexing and Book Resource Access

## 2.2 Project Concept

Develop a simplified online library catalog and search engine inspired by the PUP University Library's Koha-based online catalog.

Reference website:  
[https://ils.pup.edu.ph/](https://ils.pup.edu.ph/)

The application will function as an Online Public Access Catalog (OPAC), allowing users to search a large collection of library resources, filter search results, and view bibliographic and inventory information.

The system will use the Seattle Library Collection Inventory dataset as its primary source of records.

Unlike a complete Library Management System, LIBRA will focus exclusively on:

1. Searching library resources.
2. Filtering and sorting search results.
3. Viewing library resource information.
4. Uploading and importing CSV datasets.
5. Managing large database records.
6. Demonstrating PostgreSQL database optimization.
7. Supporting multiple physical computers through a local network.

The application should reproduce the general user experience of the PUP library search engine, particularly its prominent search bar, search field selection, filtering functionality, and search result presentation.

However, the application must have fewer features and a simpler interface.

Do not unnecessarily reproduce the full functionality of Koha.

## 2.3 Academic Project Requirements

This project is being developed for a Database Management System subject.

The professor's requirements are:

- Select an application that uses a database.
- Populate the database with many records to demonstrate performance degradation.
- Implement database concepts and optimization strategies to improve database performance.
- Configure a database environment involving multiple physical computers.

The application's database must initially demonstrate a baseline performance condition.

Afterward, database optimization techniques must be applied and evaluated through repeatable performance tests.

### Most Important Project Principle

The primary objective is to demonstrate that database performance can be improved through database administration, configuration, and tuning without immediately changing the application's source code.

Follow this priority:

**Database Configuration and Administration → Database-Level Optimization → Query Optimization → Application Code Changes.**

Application code changes must be treated as a last resort.

The PRD must explicitly identify which optimizations can be performed without modifying application source code.

---

# 3. PROPOSED TECHNOLOGY STACK

Use the following preferred technology stack:


| Component               | Technology          | Responsibility                       |
| ----------------------- | ------------------- | ------------------------------------ |
| Frontend                | Next.js / React     | Library search interface             |
| Backend                 | Python FastAPI      | API, search requests, CSV processing |
| Database                | PostgreSQL          | Primary relational database          |
| Containerization        | Docker Engine       | Runs isolated application services   |
| Orchestration           | Docker Compose      | Manages containers and services      |
| Database Administration | pgAdmin             | Database management and monitoring   |
| Connection Pooling      | PgBouncer           | Optional connection pooling          |
| Performance Testing     | Apache JMeter or k6 | Load and performance testing         |


PostgreSQL must be the primary database engine.

### 3.1 Why PostgreSQL

The PRD must explain why PostgreSQL is appropriate for this application.

Consider its support for:

- B-tree indexing.
- GIN indexing.
- Full-text search.
- pg_trgm extension.
- Query execution analysis.
- Database statistics.
- Parallel query execution.
- Configurable memory allocation.
- Concurrent database connections.
- Bulk CSV importing.
- Connection pooling integrations.

Do not introduce other database engines unless there is a compelling technical reason.

### 3.2 Local-Only Deployment

The entire application must operate locally.

Do not depend on:

- Cloud database services.
- Supabase.
- Firebase.
- Hosted backend services.
- Cloud hosting providers.
- External managed database infrastructure.

The frontend, backend, and PostgreSQL database must run through Docker on one central physical computer.

Other physical computers must access the application over the Local Area Network.

---

# 4. SYSTEM USERS AND ROLES

Keep the roles minimal.

## 4.1 Library User

The primary user of the system.

Permissions:

- Access the library search engine.
- Search library resources.
- Select search fields.
- Apply search filters.
- Sort results.
- View search results.
- Examine resource details.
- Navigate through paginated search results.

Library users must not have permission to upload, modify, or delete library records.

No account registration should be required for ordinary library searches unless technically necessary.

## 4.2 Administrator

Responsible for maintaining the dataset.

Permissions:

- Authenticate through an administrator login.
- Access the administrative interface.
- Upload CSV datasets.
- Preview CSV contents and headers.
- Validate uploaded files.
- Start database imports.
- Monitor import progress.
- View import history.
- View failed or rejected records.
- Monitor basic database statistics.
- Access database management information where appropriate.

The administrator interface must be separate from the ordinary library search interface.

---

# 5. DATASET SPECIFICATIONS

## 5.1 Primary Dataset

The system will use the Seattle Library Collection Inventory dataset.

Kaggle source:

[https://www.kaggle.com/datasets/city-of-seattle/seattle-library-collection-inventory/data](https://www.kaggle.com/datasets/city-of-seattle/seattle-library-collection-inventory/data)

Official source:

[https://catalog.data.gov/dataset/library-collection-inventory](https://catalog.data.gov/dataset/library-collection-inventory)

Official data dictionary:

[https://catalog.data.gov/dataset/integrated-library-system-ils-data-dictionary](https://catalog.data.gov/dataset/integrated-library-system-ils-data-dictionary)

The locally downloaded dataset is approximately 5GB.

The officially documented dataset fields include:

1. BibNum
2. Title
3. Author
4. ISBN
5. PublicationYear
6. Publisher
7. Subjects
8. ItemType
9. ItemCollection
10. FloatingItem
11. ItemLocation
12. ReportDate
13. ItemCount

These are candidate fields, not permission to assume that the downloaded Kaggle file is identical to the official source.

## 5.2 Dataset Inspection Requirements

Before finalizing the database schema, inspect the actual CSV file.

The PRD must require verification of:

- Actual CSV headers.
- Number of records.
- Number of columns.
- Field data types.
- Null values.
- Empty values.
- Duplicate records.
- Unique identifiers.
- Special characters.
- Unicode characters.
- Multivalued fields.
- Malformed records.
- CSV delimiter and quoting behavior.

Important considerations:

- Do not assume BibNum uniquely identifies each inventory row.
- Do not assume PublicationYear always contains valid numeric values.
- Properly handle ISBN and Subjects fields that may contain multiple values.
- Do not discard original source information.
- Preserve ReportDate as an inventory snapshot date.
- Do not assume that ItemCount represents live borrowing availability.

The PRD must recommend a suitable database schema based on the actual data characteristics.

If the actual dataset is unavailable during PRD generation, clearly document the assumptions and leave final schema decisions pending inspection.

Do not fabricate dataset statistics.

---

# 6. FUNCTIONAL REQUIREMENTS

The system must prioritize the following core features.

## 6.1 Library Search Engine

Create a prominent search bar inspired by the PUP University Library's catalog.

Users must be able to search through the following fields:

- All Fields / Keyword.
- Title.
- Author.
- ISBN.
- Subject.
- BibNum.

Search functionality must be handled by the backend and PostgreSQL.

Do not download the entire dataset and perform searching through frontend filtering.

All major search operations must be executed through database queries.

## 6.2 Search Result Filtering

Allow users to narrow search results through the following filters, subject to the availability and validity of the corresponding dataset fields:

- Item Type.
- Item Collection.
- Item Location.
- Publication Year.
- Report Date.
- Floating Item.

Filters must support individual and combined filtering.

Users should be able to apply multiple filters simultaneously.

Filtering must be processed by PostgreSQL rather than loading all records into application memory.

## 6.3 Sorting

Allow users to sort search results using appropriate fields:

- Title.
- Author.
- Publication Year.
- Item Count.

Only support sorting options that are meaningful based on the actual imported dataset.

## 6.4 Search Result Presentation

Each result should display relevant bibliographic and inventory information.

Proposed fields:

- Title.
- Author.
- ISBN.
- Publisher.
- Publication Year.
- Subject.
- Item Type.
- Item Collection.
- Item Location.
- Item Count.
- Report Date.

Provide a detailed resource view when appropriate.

Clearly distinguish library inventory quantities from actual real-time borrowing availability.

## 6.5 Server-Side Pagination

Implement server-side pagination.

Requirements:

- Users must not retrieve the complete dataset when viewing search results.
- Each page should retrieve only the required number of records.
- Pagination must work with search terms, filters, and sorting.
- Evaluate OFFSET-based pagination.
- Investigate keyset pagination for large result sets when appropriate.

Do not introduce unnecessary pagination complexity without a measurable benefit.

## 6.6 CSV Upload and Database Population

This is a critical administrative feature.

Administrators must be able to upload CSV datasets to populate or refresh the PostgreSQL database.

The application must accommodate the approximately 5GB project dataset.

### Upload Requirements

- Accept large CSV uploads.
- Provide an administrative CSV upload interface.
- Display selected file information.
- Inspect CSV column headers.
- Preview a limited number of records.
- Validate file structure.
- Validate the presence of required fields.
- Detect malformed records.
- Handle null and invalid values.
- Display import progress.
- Provide successful and failed import information.
- Maintain an import history.
- Prevent accidental duplicate imports.
- Support controlled append and replacement operations.
- Preserve the existing valid dataset if a replacement import fails.

### Large File Handling

Do not load the entire CSV file into application memory.

The import workflow must use streaming or another memory-efficient approach.

Investigate PostgreSQL bulk-import functionality, particularly:

- COPY FROM STDIN.
- Server-side COPY where appropriate.
- Staging tables.
- Temporary file storage.
- Batch validation.

Account for the fact that a 5GB CSV upload may require significant network transfer time, disk capacity, and temporary storage.

The backend must not create unnecessary copies of the entire dataset.

The PRD must define how files move from the upload interface to the staging storage accessible to the importing service.

### Import Safety

The import process must avoid corrupting existing records.

Consider:

1. Upload.
2. File inspection.
3. Validation.
4. Staging.
5. Bulk ingestion.
6. Data checks.
7. Controlled insertion or replacement.
8. Import completion.
9. Import logging.

Do not assume every upload should automatically replace the existing database contents.

Clearly distinguish append, replace, and duplicate-handling behaviors.

---

# 7. DATABASE ARCHITECTURE AND SCHEMA DESIGN

Use PostgreSQL as the primary relational database.

The PRD must propose an appropriate schema based on the inspected dataset.

Explain:

- Table structure.
- Column types.
- Primary keys.
- Foreign keys, where necessary.
- Unique constraints.
- Appropriate indexes.
- Relationships.
- Data validation rules.

Consider whether a staging table and a finalized library inventory table are appropriate.

Do not unnecessarily normalize or denormalize the dataset without explaining the impact on search and import performance.

### Important Distinction

The database schema should remain stable throughout the initial optimization experiments.

Prioritize performance improvements that do not require changing the existing logical table structure.

Examples include:

- PostgreSQL server configuration.
- Database maintenance.
- Statistics updates.
- Index creation.
- Connection pooling.
- Docker resource configuration.
- Storage configuration.

The PRD must distinguish between:

**Logical schema changes:** Adding or changing columns, tables, relationships, and data structures.

**Physical database optimization:** Creating indexes, tuning memory, adjusting database settings, maintaining statistics, and managing connections.

The latter must be prioritized.

---

# 8. DOCKER-BASED DEPLOYMENT ARCHITECTURE

THIS SECTION MUST REFLECT THE REVISED PHYSICAL COMPUTER ARRANGEMENT.

The application server and database server will be consolidated into ONE physical computer.

Docker Engine and Docker Compose will manage the application and database services.

## 8.1 Computer 1: Central Docker Host

This computer will host the complete application infrastructure.

Install:

- Docker Engine.
- Docker Compose.

Run the following containers:

### Frontend Container

Technology: Next.js / React.

Responsibilities:

- Serve the library search interface.
- Display search filters.
- Present search results.
- Communicate with the backend API.

### Backend Container

Technology: Python FastAPI.

Responsibilities:

- Handle search requests.
- Process filters and sorting.
- Handle pagination.
- Process administrative CSV uploads.
- Manage import validation.
- Communicate with PostgreSQL.
- Return search results to the frontend.

### Database Container

Technology: PostgreSQL.

Responsibilities:

- Store the library inventory dataset.
- Process search queries.
- Execute filtering and sorting operations.
- Maintain indexes and statistics.
- Support database administration.
- Provide database performance monitoring information.

### Optional Administration Container

Technology: pgAdmin.

Responsibilities:

- Database administration.
- Query execution.
- Database monitoring.
- Schema inspection.
- Index management.

### Optional Connection Pooler

Technology: PgBouncer.

Responsibilities:

- Manage database connections.
- Reduce connection establishment overhead.
- Improve connection handling when concurrency makes pooling beneficial.

PgBouncer may be introduced during the performance optimization phase rather than required in the initial deployment.

## 8.2 Docker Compose Requirements

The services must be defined in a Docker Compose configuration.

The PRD must specify:

- Container names or service names.
- Docker images.
- Service dependencies.
- Environment variables.
- Internal network configuration.
- Published ports.
- Persistent volumes.
- Restart policies.
- Health checks.
- Resource allocation considerations.

Use internal Docker networking for service communication.

For example, the FastAPI backend should communicate with PostgreSQL using the database service name and its internal port, rather than localhost.

Do not expose PostgreSQL directly to ordinary LAN clients.

Only publish the application entry point and administrative services when required.

### 8.3 Persistent Storage

The PostgreSQL container must use persistent Docker volumes.

Database records must survive:

- Container stops.
- Container restarts.
- Container recreation.
- Application updates.

The CSV staging directory must also use appropriate persistent storage.

The PRD must distinguish between:

- Database storage volume.
- CSV upload staging volume.
- Backup storage.
- Temporary files.

### 8.4 Container Resource Management

Investigate Docker CPU and memory resource allocation.

Consider:

- CPU availability.
- Memory limits.
- PostgreSQL memory configuration.
- Container resource consumption.
- Host operating system overhead.

Do not allocate the host's entire available RAM to PostgreSQL.

PostgreSQL memory settings must be compatible with the actual Docker container memory limit and expected query concurrency.

### 8.5 Reproducibility

The complete infrastructure must be reproducible.

A documented Docker Compose configuration must allow the application services to be started and stopped without requiring manual installation of PostgreSQL, Node.js, or Python dependencies on every client computer.

Use pinned and compatible container image versions rather than relying blindly on latest tags.

---

# 9. MULTI-COMPUTER LOCAL NETWORK ARCHITECTURE

The system must involve multiple physical computers connected through a Local Area Network.

The application and database servers will operate on the same physical computer, but remain separate Docker containers.

Docker containers must not be counted as separate physical computers.

## 9.1 Computer 1: Central Docker Host

Responsibilities:

- Host the complete Docker environment.
- Run the frontend container.
- Run the backend container.
- Run the PostgreSQL container.
- Store the library dataset.
- Process search operations.
- Handle CSV uploads.
- Perform database administration.
- Perform optimization experiments.

## 9.2 Computer 2: Library Client

Responsibilities:

- Access the application through a web browser.
- Perform library searches.
- Apply filters.
- Navigate through results.
- View library resource information.

## 9.3 Computer 3: Additional Client / Testing Computer

Responsibilities:

- Access the same application.
- Execute concurrent searches.
- Test filtering and sorting.
- Help simulate multiple users.
- Participate in network-based performance tests.

Additional physical client computers may be included.

## 9.4 Network Communication Flow

The architecture must follow this process:

1. Client computers connect to the central Docker host using its LAN IP address.
2. The frontend serves the library search interface.
3. Search requests are routed to the FastAPI backend.
4. The backend communicates with PostgreSQL through the internal Docker network.
5. PostgreSQL processes the requested search.
6. Results are returned to the backend.
7. The backend delivers the results to the frontend.
8. The frontend displays the records to the requesting client.

## 9.5 LAN Requirements

Specify:

- Local IP configuration.
- Application access URL.
- Port mapping.
- Firewall considerations.
- Internal Docker network.
- Database network isolation.
- Remote client access procedures.

Use an illustrative LAN URL in the documentation, such as:

[http://192.168.1.100:3000](http://192.168.1.100:3000)

Clearly indicate that the actual IP depends on the deployment network.

Only the intended application port should normally be accessible to library clients.

### Academic Requirement Consideration

Explain how the centralized Docker host and separate physical client computers satisfy the multi-computer deployment requirement.

Explicitly identify the possibility that the instructor may require the application and database servers to operate on separate physical devices.

Do not redesign the current architecture around separate server computers unless the academic requirements specifically demand it.

---

# 10. DATABASE PERFORMANCE OPTIMIZATION STRATEGY

THIS IS THE MOST IMPORTANT TECHNICAL COMPONENT OF LIBRA.

The performance strategy must prioritize improvements that can be made without modifying application source code or changing the logical database schema.

Design a phased database optimization plan.

## PHASE 1: BASELINE PERFORMANCE

Establish an initial database condition.

Requirements:

- Import the actual Seattle Library dataset.
- Record the initial database size.
- Record table size and disk usage.
- Record existing index sizes.
- Record PostgreSQL configuration.
- Measure representative search queries.
- Monitor resource utilization.

Representative operations:

1. Exact BibNum search.
2. Title search.
3. Author search.
4. ISBN search.
5. Subject search.
6. Multiple simultaneous filters.
7. Sorting.
8. Pagination.
9. Concurrent searches.
10. Large CSV import.

Use a minimally indexed baseline while retaining indexes and constraints required for basic data integrity.

Avoid deliberately disabling essential primary-key or integrity mechanisms.

Measure:

- Query execution time.
- Average response time.
- Median response time.
- 95th percentile response time.
- Queries per second.
- CPU utilization.
- RAM utilization.
- Disk I/O.
- Database cache behavior.

The baseline must be documented before introducing optimizations.

## PHASE 2: POSTGRESQL CONFIGURATION TUNING

Investigate database settings that can improve performance without changing application source code or logical database structure.

Consider:

- shared_buffers.
- effective_cache_size.
- work_mem.
- maintenance_work_mem.
- max_connections.
- max_worker_processes.
- max_parallel_workers.
- max_parallel_workers_per_gather.
- random_page_cost.
- effective_io_concurrency.
- Checkpoint configuration.
- WAL configuration.
- Autovacuum configuration.

For each setting:

1. Explain its purpose.
2. Explain its performance impact.
3. Explain its tuning procedure.
4. Identify hardware dependencies.
5. Identify risks and trade-offs.
6. Explain how to measure its effectiveness.
7. Provide a rollback approach.

Avoid blindly assigning fixed values.

The recommendations must account for available RAM, CPU cores, storage, Docker resource limits, and query concurrency.

Make clear that effective_cache_size is a planner estimate, not actual allocated memory.

Explain that work_mem can be consumed by multiple operations across concurrent database sessions.

## PHASE 3: DATABASE MAINTENANCE AND STATISTICS

Investigate:

- VACUUM.
- ANALYZE.
- VACUUM ANALYZE.
- Table statistics.
- Index statistics.
- Dead tuples.
- Sequential scans.
- Index scans.
- Long-running queries.
- Cache hit ratios.
- Database disk usage.

Explain how database maintenance and accurate statistics help PostgreSQL choose efficient execution plans.

Prioritize administrative operations instead of source code modifications.

## PHASE 4: CONNECTION POOLING

Evaluate PgBouncer as an optional optimization.

Explain:

- PostgreSQL connection overhead.
- Connection pooling.
- Pooling modes.
- Connection limits.
- Pool sizing.
- Performance under concurrent workloads.

Evaluate the effect of connection pooling using equivalent test conditions.

Do not assume connection pooling will automatically improve every search query.

## PHASE 5: DATABASE-LEVEL INDEXING

After configuration tuning and execution plan analysis, investigate appropriate indexes.

Consider:

### B-tree Indexes

For:

- Exact-match searching.
- Equality filters.
- Appropriate range conditions.
- Sorting.

### GIN Indexes

For:

- Full-text search.
- Array or other supported searchable structures.
- Appropriate text-search operations.

### pg_trgm

For:

- Substring searching.
- Similarity searching.
- Appropriate title and author matching.

### Composite Indexes

For:

- Frequently combined filtering conditions.
- Common query patterns involving multiple fields.

### Partial Indexes

For:

- Frequently queried subsets of records where appropriate.

Recommend indexes only after evaluating representative queries and their execution plans.

Do not index every column automatically.

Explain the effects of additional indexes on:

- Disk usage.
- Import duration.
- Write performance.
- Index maintenance.
- Search execution time.

Creating indexes is allowed during optimization as long as it does not require modifying the existing logical table structure.

## PHASE 6: APPLICATION-LEVEL OPTIMIZATION

Only consider application source code changes after database-level strategies have been tested.

Investigate:

- SQL query restructuring.
- Application-level caching.
- API response optimization.
- Reducing unnecessary requests.
- Query parameter optimization.
- Pagination improvements.
- Frontend rendering improvements.

Clearly identify every technique that requires application source code modifications.

### Required Optimization Priority

1. PostgreSQL configuration.
2. Database maintenance and statistics.
3. Docker resource and storage tuning.
4. Connection pooling.
5. Database-level indexing.
6. SQL query optimization.
7. Application-level caching and code modifications.

The PRD must not make application code modification the first solution to slow searches.

---

# 11. DATABASE MONITORING AND ADMINISTRATION

Define the administrative and monitoring capabilities needed for the project.

Consider:

- pgAdmin.
- PostgreSQL system views.
- pg_stat_activity.
- pg_stat_database.
- pg_stat_user_tables.
- pg_stat_user_indexes.
- pg_stat_statements.
- Docker container resource monitoring.

Where useful, identify which information can be collected through PostgreSQL itself and which requires external monitoring tools.

The project should be able to demonstrate:

- Current database activity.
- Running queries.
- Table sizes.
- Index sizes.
- Sequential scans.
- Index scans.
- Database connection counts.
- Query execution statistics.
- Docker CPU and memory usage.

Do not overbuild a monitoring dashboard.

Use existing administration tools where they are sufficient.

---

# 12. PERFORMANCE BENCHMARKING AND EVALUATION

The PRD must establish a repeatable methodology for proving performance improvements.

The goal is to compare the initial baseline against each optimized configuration.

## 12.1 Benchmarking Tools

Consider:

- PostgreSQL EXPLAIN ANALYZE.
- EXPLAIN (ANALYZE, BUFFERS).
- pg_stat_statements.
- pgAdmin monitoring.
- Apache JMeter.
- k6.
- Docker resource monitoring.

## 12.2 Benchmarking Scenarios

Test the following operations:


| Test | Operation               |
| ---- | ----------------------- |
| T1   | Exact identifier search |
| T2   | Title search            |
| T3   | Author search           |
| T4   | ISBN search             |
| T5   | Subject search          |
| T6   | Multiple filters        |
| T7   | Sorting                 |
| T8   | Pagination              |
| T9   | Concurrent searches     |
| T10  | CSV import duration     |


## 12.3 Concurrent User Testing

Consider the following concurrency levels:

- 1 user.
- 5 users.
- 10 users.
- 20 users.

These are proposed test levels and must be adjusted based on hardware capacity.

Use the additional physical client computers to generate requests over the LAN.

## 12.4 Performance Metrics

Measure:

1. Average response time.
2. Median response time.
3. 95th percentile response time.
4. Queries per second.
5. CPU utilization.
6. Memory utilization.
7. Disk I/O.
8. Cache hit behavior.
9. Database execution time.
10. CSV import time.

## 12.5 Fair Testing Conditions

All baseline and optimized comparisons must use:

- The same dataset.
- The same logical query.
- The same result requirements.
- The same host machine.
- Comparable Docker CPU and memory allocations.
- Comparable concurrency.
- Documented PostgreSQL configurations.

Distinguish cold-cache and warm-cache tests.

Do not claim that a configuration is faster merely because a subsequent test benefits from cached data.

The PRD must include a procedure for repeating experiments and documenting results.

## 12.6 Proposed Acceptance Targets

Define measurable proposed acceptance criteria.

Examples:

- Search results must be logically equivalent before and after optimization.
- All supported filters must function together.
- The database must support the defined concurrent user tests.
- CSV imports must not require loading the entire file into application memory.
- The optimized configuration should demonstrate a measurable reduction in response time for selected benchmark queries.

A proposed performance improvement target may be included, but must be labeled provisional until the baseline and actual hardware are known.

Do not invent test results or guarantee a specific performance improvement.

---

# 13. USER INTERFACE AND DESIGN REQUIREMENTS

Reference:

[https://ils.pup.edu.ph/](https://ils.pup.edu.ph/)

Use the PUP University Library catalog as the primary UI and functional reference.

The interface should have:

- Clean academic library styling.
- Prominent search bar.
- Search field selection.
- Clear filter controls.
- Readable search results.
- Simple navigation.
- Responsive layout.
- Professional typography.
- Minimal unnecessary elements.

The homepage should prioritize searching.

The administrator interface must be separate from the ordinary library search interface.

## 13.1 Suggested Main Pages

1. Homepage / Library Search.
2. Search Results.
3. Resource Details.
4. Administrator Login.
5. CSV Upload and Import Management.
6. Basic Administrative Import History.

Do not introduce unnecessary application features.

## 13.2 Explicitly Excluded Features

Do not implement:

- Book reservations.
- Borrowing and returning.
- Membership management.
- Online payments.
- Book recommendation systems.
- Chatbots.
- E-book readers.
- Full circulation management.
- External subscription integrations.
- Social features.

The system is a library search engine, not a complete library management platform.

---

# 14. NON-FUNCTIONAL REQUIREMENTS

## 14.1 Performance

- Efficient searching over a large dataset.
- Server-side filtering.
- Server-side sorting.
- Server-side pagination.
- Concurrent user support.
- Memory-efficient CSV ingestion.

## 14.2 Reliability

- Safe bulk imports.
- Data validation.
- Import error handling.
- Database persistence.
- Backup and recovery.
- Controlled dataset replacement.

## 14.3 Security

- Administrator authentication.
- Role-based authorization.
- SQL injection protection.
- CSV validation.
- Restricted database exposure.
- Secure environment variable handling.
- Restricted administrative access.

## 14.4 Maintainability

- Separation of frontend, backend, and database services.
- Docker Compose-based deployment.
- Documented database configuration.
- Reproducible database tuning procedures.
- Documented backup and recovery.

## 14.5 Deployment

- Entire server infrastructure must operate on one physical Docker host.
- Other physical computers must access the application through LAN.
- No cloud service dependency.
- Persistent PostgreSQL storage.
- Reproducible container startup and shutdown.

---

# 15. REQUIRED PRD OUTPUT STRUCTURE

Generate the final PRD using the following sections:

1. Executive Summary
2. Project Background
3. Problem Statement
4. Project Objectives
5. Project Scope
6. Target Users and User Roles
7. User Stories
8. Functional Requirements
9. Non-Functional Requirements
10. Dataset Description and Data Dictionary
11. Database Schema and Architecture
12. Application Architecture
13. Docker and Containerization Architecture
14. Multi-Computer LAN Architecture
15. CSV Upload and Data Ingestion Workflow
16. Database Performance Optimization Strategy
17. Database Monitoring and Administration
18. Performance Benchmarking and Evaluation
19. User Interface and Navigation
20. Security Requirements
21. Acceptance Criteria
22. Assumptions and Constraints
23. Risks and Mitigation Strategies
24. Out-of-Scope Features
25. Development Phases and Milestones

## Documentation Requirements

For every functional requirement, provide a unique identifier:

FR-001, FR-002, FR-003, etc.

For every non-functional requirement, provide:

NFR-001, NFR-002, NFR-003, etc.

For acceptance criteria, specify how the requirement can be verified or tested.

Use tables where they improve clarity.

Use Mermaid diagrams for:

- Overall system architecture.
- Docker container architecture.
- Multi-computer LAN topology.
- Library search workflow.
- CSV upload and ingestion workflow.
- Database optimization workflow.

The diagrams must distinguish physical computers from Docker containers and their internal services.

---

# 16. DEVELOPMENT PHASES

Propose a practical development sequence.

### Phase 1: Requirements and Dataset Inspection

- Inspect the actual CSV.
- Confirm the dataset fields.
- Analyze the record structure.
- Determine storage requirements.
- Establish database design assumptions.

### Phase 2: Docker Infrastructure

- Configure Docker.
- Create Docker Compose services.
- Configure PostgreSQL.
- Establish persistent storage.
- Establish internal networking.
- Confirm LAN connectivity.

### Phase 3: Database and Import Implementation

- Create the initial schema.
- Implement large CSV upload handling.
- Implement data validation.
- Implement bulk importing.
- Verify imported record counts.

### Phase 4: Core Application Development

- Develop the library search homepage.
- Implement search fields.
- Implement filters.
- Implement sorting.
- Implement pagination.
- Implement resource details.

### Phase 5: Administration

- Implement administrator authentication.
- Implement CSV management.
- Implement import history.
- Implement import validation and reporting.

### Phase 6: Baseline Performance Testing

- Establish the initial benchmark.
- Execute representative queries.
- Record performance metrics.
- Record Docker and database resource utilization.

### Phase 7: Database Optimization

- Tune PostgreSQL configuration.
- Perform database maintenance.
- Evaluate connection pooling.
- Analyze query execution plans.
- Introduce appropriate indexes.
- Compare performance.

### Phase 8: Multi-Computer Testing

- Connect physical client computers.
- Test searching through LAN.
- Perform concurrent requests.
- Measure network and database behavior.

### Phase 9: Evaluation and Documentation

- Compare baseline and optimized results.
- Document database configurations.
- Document optimization procedures.
- Prepare results and technical evaluation.

The development phases must be realistic and must respect dependencies between tasks.

---

# 17. IMPORTANT INSTRUCTIONS AND RESTRICTIONS

Follow these instructions throughout PRD generation:

1. Prioritize technical correctness over unnecessary completeness.
2. Do not invent dataset columns or statistics.
3. Do not claim inventory quantities represent real-time availability.
4. Do not assume BibNum is unique without verification.
5. Do not automatically index every database column.
6. Do not introduce unnecessary application features.
7. Do not recommend changing source code as the first optimization strategy.
8. Prioritize PostgreSQL administration and configuration.
9. Distinguish database schema modifications from physical database optimizations.
10. Explicitly address the revised Docker deployment architecture.
11. Distinguish physical computers from Docker containers.
12. Explicitly explain the multi-computer networking arrangement.
13. Consider Docker memory and CPU limitations when tuning PostgreSQL.
14. Do not load the entire 5GB CSV into application memory.
15. Do not fabricate performance benchmarks or experimental results.
16. Identify hardware-dependent configurations.
17. Provide rollback considerations for database tuning.
18. Use official PostgreSQL and Docker documentation as technical references.
19. Clearly mark unresolved technical decisions as assumptions or open questions.
20. Ensure that all optimization experiments are reproducible.

If the available information is insufficient for a specific design decision, state what must be verified rather than inventing a solution.

Do not silently make assumptions about the user's hardware, network, dataset structure, or available storage.

---

# 18. FINAL DELIVERABLE

Produce a comprehensive, professional, technically grounded Product Requirements Document for:

**LIBRA – Library Indexing and Book Resource Access**

The system must be a simplified PostgreSQL-powered library search engine featuring:

- Library resource searching.
- Search result filtering and sorting.
- Server-side pagination.
- CSV dataset uploading.
- Large-scale database population.
- Docker-based deployment.
- One central physical Docker host.
- Separate physical client computers connected through LAN.
- PostgreSQL database administration.
- Database-first performance optimization.
- Measurable baseline and optimized performance comparisons.

The most important design philosophy is:

**Build a simple library search application around a large dataset, then demonstrate how proper database administration and optimization techniques can significantly improve its performance without initially modifying application source code.**

The PRD must be detailed enough to serve as the authoritative blueprint for a separate software engineering team or AI coding agent to implement the application.