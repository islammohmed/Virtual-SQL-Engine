# Virtual SQL Engine

A lightweight, in-memory SQL database engine built with NestJS that implements a custom SQL parser and fixed-length record storage system. This project provides a RESTful API for executing SQL commands including DDL (Data Definition Language) and DML (Data Manipulation Language) operations.

## Features

### SQL Operations Supported

#### Data Definition Language (DDL)
- **CREATE TABLE** - Create new tables with typed columns and constraints
- **ALTER TABLE** - Rename existing tables
- **DROP TABLE** - Delete tables and their data

#### Data Manipulation Language (DML)
- **SELECT** - Query data with WHERE conditions, LIMIT, and OFFSET
- **INSERT** - Add new rows with unique and primary key validation
- **UPDATE** - Modify existing rows based on conditions
- **DELETE** - Remove rows matching specified criteria

### Key Features
- ✅ Custom SQL parser from scratch (no external SQL parsing libraries)
- ✅ Fixed-length record storage for efficient data access
- ✅ Primary key and unique constraint enforcement
- ✅ Soft delete mechanism (records marked as deleted, not removed)
- ✅ File-based persistence (JSON schema files and binary data files)
- ✅ RESTful API endpoints for SQL execution
- ✅ Support for multiple data types (INT, VARCHAR, BOOLEAN, DATE, FLOAT, etc.)

## Architecture

### Project Structure

```
src/
├── app.controller.ts      # REST API endpoints
├── app.module.ts          # Main application module
├── main.ts                # Application entry point
├── data/
│   ├── data.service.ts    # Data manipulation operations
│   └── fixed-record.helper.ts  # Fixed-length record utilities
├── execute/
│   ├── execute.service.ts # SQL execution orchestration
│   └── execute.module.ts
├── parser/
│   └── AST.ts             # SQL parser and AST generator
├── schema/
│   ├── schema.service.ts  # Schema management
│   └── schema.module.ts
└── database/
    ├── schema/            # Table schema JSON files
    ├── data/              # Binary data files
    └── history/           # (Future: transaction history)
```

### Components

#### Parser (`AST.ts`)
- Custom lexer and parser for SQL statements
- Generates Abstract Syntax Trees (AST) for each SQL command
- Supports complex WHERE clauses with comparison operators

#### Schema Service
- Manages table schemas stored as JSON files
- Handles table creation, deletion, and renaming
- Validates table existence and schema integrity

#### Data Service
- Implements fixed-length record storage format
- Handles CRUD operations with binary file I/O
- Enforces constraints (primary keys, unique values)
- Implements soft delete mechanism

#### Execute Service
- Orchestrates SQL command execution
- Routes DDL and DML commands to appropriate services
- Builds predicates from WHERE clauses for filtering

## Installation

### Prerequisites
- Node.js (v14 or higher)
- npm or yarn

### Setup

```bash
# Clone the repository
git clone <repository-url>
cd virtual-sql-engine

# Install dependencies
npm install

# Start the development server
npm run start:dev
```

The server will start on `http://localhost:3000`

## Usage

### API Endpoints

#### 1. Execute DDL Commands
**Endpoint:** `POST /execute/ddl`

**Request Body:**
```json
{
  "sql": "CREATE TABLE users (id INT PRIMARY KEY, name VARCHAR(50), email VARCHAR(100) UNIQUE, active BOOLEAN)"
}
```

**Examples:**

```bash
# Create a table
curl -X POST http://localhost:3000/execute/ddl \
  -H "Content-Type: application/json" \
  -d '{"sql": "CREATE TABLE users (id INT PRIMARY KEY, name VARCHAR(50), email VARCHAR(100) UNIQUE)"}'

# Rename a table
curl -X POST http://localhost:3000/execute/ddl \
  -H "Content-Type: application/json" \
  -d '{"sql": "ALTER TABLE users RENAME TO customers"}'

# Drop a table
curl -X POST http://localhost:3000/execute/ddl \
  -H "Content-Type: application/json" \
  -d '{"sql": "DROP TABLE users"}'
```

#### 2. Execute DML Commands
**Endpoint:** `POST /execute/dml`

**Examples:**

```bash
# Insert a row
curl -X POST http://localhost:3000/execute/dml \
  -H "Content-Type: application/json" \
  -d '{"sql": "INSERT INTO users (id, name, email) VALUES (1, \"John Doe\", \"john@example.com\")"}'

# Select rows
curl -X POST http://localhost:3000/execute/dml \
  -H "Content-Type: application/json" \
  -d '{"sql": "SELECT * FROM users WHERE id = 1"}'

# Update rows
curl -X POST http://localhost:3000/execute/dml \
  -H "Content-Type: application/json" \
  -d '{"sql": "UPDATE users SET name = \"Jane Doe\" WHERE id = 1"}'

# Delete rows
curl -X POST http://localhost:3000/execute/dml \
  -H "Content-Type: application/json" \
  -d '{"sql": "DELETE FROM users WHERE id = 1"}'
```

### Supported Data Types

- **Integer Types:** `INT`, `INTEGER`, `SERIAL`, `BIGINT`, `SMALLINT`
- **String Types:** `VARCHAR(n)`, `CHAR(n)`, `TEXT`
- **Boolean:** `BOOLEAN`, `BOOL`
- **Date/Time:** `TIMESTAMP`, `DATE`, `DATETIME`
- **Numeric:** `FLOAT`, `DOUBLE`, `REAL`

### Constraints

- **PRIMARY KEY** - Ensures uniqueness and identifies records
- **UNIQUE** - Prevents duplicate values in a column

### WHERE Clause Operators

- `=` - Equal to
- `!=` or `<>` - Not equal to
- `>` - Greater than
- `<` - Less than
- `>=` - Greater than or equal to
- `<=` - Less than or equal to

## Development

### Available Scripts

```bash
# Development
npm run start:dev      # Start with hot reload

# Production
npm run build          # Build the project
npm run start:prod     # Run production build

# Code Quality
npm run lint           # Lint code
npm run format         # Format code with Prettier

# Testing
npm run test           # Run unit tests
npm run test:watch     # Run tests in watch mode
npm run test:cov       # Generate test coverage
```

## Technical Details

### Fixed-Length Record Storage

The engine uses a fixed-length record format for efficient random access:

- Each record has a predetermined size based on column definitions
- Records include a soft delete flag (`_deleted`)
- Binary encoding provides compact storage
- Direct file positioning enables fast updates and deletes

### Data Persistence

- **Schema Files:** JSON files in `src/database/schema/`
- **Data Files:** Binary files in `src/database/data/`
- Each table has separate schema and data files

### Constraint Enforcement

- Primary key and unique constraints checked before insertion
- Violations throw `BadRequestException` with descriptive messages
- Soft deletes preserve data integrity for historical queries

## Limitations

- No support for JOINs (single table queries only)
- Limited WHERE clause complexity (single condition per query)
- No indexing (linear scans for all queries)
- No transaction support
- No concurrent access control
- Fixed-length storage may waste space for variable-length data

## Future Enhancements

- [ ] Multi-table JOINs
- [ ] Complex WHERE clauses (AND, OR, nested conditions)
- [ ] Indexing for faster queries
- [ ] Transaction support with ACID properties
- [ ] Query optimization
- [ ] Concurrent access with locking mechanisms
- [ ] Support for ALTER TABLE ADD/DROP COLUMN
- [ ] Aggregate functions (COUNT, SUM, AVG, etc.)
- [ ] ORDER BY clause
- [ ] GROUP BY and HAVING clauses

## Contributing

Contributions are welcome! Please feel free to submit issues or pull requests.

## License

UNLICENSED - Private project

## Author

Built with NestJS and TypeScript
