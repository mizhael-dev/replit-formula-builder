### 1. PRD including App Flow

#### Product Requirements Document (PRD) for Simplified Formula Builder Prototype

**Project Overview**  
Dear Replit Coding Agent, this document outlines the requirements for building a Simplified Formula Builder prototype. This no-code tool enables users to create, manage, and test formulas for sales data analysis using a visual interface. The app will generate SQL queries from these formulas, execute them on a sample PostgreSQL database, and display results in a React frontend. It will also provide Scala code for each formula for use in production environments.

**Objectives**  
- Allow users to define and name numerical and simple categorical formulas visually.  
- Support formulas with more than three elements and user-selected aggregation methods (sum or weighted average).  
- Generate and display SQL queries and Scala code for each formula.  
- Execute formulas on sample data and show results with drill-down options to price point details.  

**Scope**  
- **In Scope:**  
  - Visual formula builder for numerical and categorical formulas.  
  - Aggregation methods: sum and weighted average.  
  - SQL query generation and execution on PostgreSQL.  
  - Scala code generation for production use.  
  - Result display with drill-down to price point details.  
- **Out of Scope:**  
  - Advanced formula types (e.g., relative metrics).  
  - Production-level error handling and scalability.  
  - Direct integration with production environments.  

**User Personas**  
- **Business Analyst:**  
  - Needs to create and test formulas quickly without coding skills.  
  - Requires transparency into formula computation and aggregation logic.  

**Functional Requirements**  
1. **Formula Creation:**  
   - Support numerical formulas with more than three elements (e.g., `adjusted_profit = revenue - cost + tax - discount`).  
   - Support simple categorical formulas (e.g., `if adjusted_profit > 0 then 'Profitable' else 'Loss'`).  
   - Allow users to select aggregation methods: sum or weighted average.  
2. **Formula Management:**  
   - Store formulas with a unique name and JSON definition.  
   - Enable editing or deletion of existing formulas.  
3. **SQL and Scala Generation:**  
   - Generate SQL queries for testing and Scala code for production.  
   - Display both SQL and Scala outputs to the user.  
4. **Testing and Results:**  
   - Allow testing of formulas on sample data with result display.  
   - Provide drill-down access to price point details in results.  

**Non-Functional Requirements**  
- **Usability:** Provide an intuitive visual interface with real-time validation.  
- **Performance:** Handle small to medium-sized datasets efficiently.  
- **Security:** Implement basic input sanitization to prevent SQL injection.  

**App Flow**  
1. **Formula Creation:**  
   - User opens the formula builder, selects facts (e.g., revenue, cost), operators (e.g., +, -), and constants.  
   - User names the formula and chooses an aggregation method (sum or weighted average).  
   - Formula is validated and saved as a JSON object.  
2. **Formula Testing:**  
   - User selects a saved formula and clicks "Test."  
   - The app generates an SQL query, executes it on the sample PostgreSQL database, and displays the results.  
   - Scala code for the formula is generated and shown alongside the results.  
3. **Result Review:**  
   - User views computed results in a table with an option to drill down to price point details.  
   - User can copy the Scala code for use in production systems.  



---

### 2. Techstack Summary, Frontend Guidelines, and Backend Structure

#### Techstack Summary
Dear Replit Coding Agent, use the following technologies to build the Simplified Formula Builder prototype:  
- **Frontend:** React  
  - Selected for its component-based architecture and flexibility in building interactive UIs.  
- **Backend:** Flask (Python)  
  - Chosen for its lightweight framework and ease of API development.  
- **Database:** PostgreSQL  
  - Reliable for storing sample sales data and executing complex queries.  
- **Production Code:** Scala (for Spark SQL)  
  - Generated for compatibility with production environments like Databricks.  

#### Frontend Guidelines
Build the React frontend with these specifications:  
- **Visual Formula Builder:**  
  - Implement a block-based or drag-and-drop interface for creating formulas.  
  - Support nested conditions and formulas with more than three elements.  
- **Real-Time Validation:**  
  - Highlight errors (e.g., missing operands) as users construct formulas.  
- **Result Display:**  
  - Display computed results in a table with clickable rows for price point drill-downs.  
  - Show generated Scala code in a formatted code block.  
- **UI Components:**  
  - Use dropdown menus for selecting facts (e.g., revenue, cost) and operators (e.g., +, -).  
  - Provide input fields for constants and formula names.  

#### Backend Structure
Structure the Flask backend as follows:  
- **Formula Controller:**  
  - Create REST endpoints for CRUD operations on formulas (e.g., `/formulas` for GET, POST; `/formulas/<id>` for PUT, DELETE).  
- **SQL Generator Service:**  
  - Convert formula JSON definitions into executable SQL queries.  
  - Support aggregation methods: sum and weighted average.  
- **Query Executor Service:**  
  - Execute generated SQL queries on the PostgreSQL database and return results.  
- **Scala Code Generator Service:**  
  - Generate Scala code wrapping the SQL query for Spark SQL execution.  
- **Database Schema:**  
  - Use a `sales_data` table with columns:  
    - `product` (text)  
    - `market` (text)  
    - `week` (integer)  
    - `price_point` (numeric(10,2))  
    - `revenue` (numeric)  
    - `cost` (numeric)  
    - `units` (numeric)  



---

### 3. Implementation Plan with Prompts for Code Generation

#### Implementation Plan
Dear Replit Coding Agent, follow this plan to implement the Simplified Formula Builder prototype in the order specified below. Each step includes a detailed prompt to guide your code generation.

1. **Database Setup**  
   - Set up the PostgreSQL database and populate it with sample data.  
2. **Backend API Development**  
   - Build Flask endpoints for managing formulas.  
3. **SQL Generation Logic**  
   - Implement logic to translate formula JSON into SQL queries.  
4. **Formula Testing and Execution**  
   - Create an endpoint to execute SQL queries and return results.  
5. **Frontend Development**  
   - Develop the React visual formula builder and result display.  
6. **Scala Code Generation**  
   - Add logic to generate Scala code from SQL queries.  

#### List of Clear, Detailed Prompts for Code Generation
1. **Database Setup**  
   - "Create a PostgreSQL database in Replit and set up a table named `sales_data` with columns: `product` (text), `market` (text), `week` (integer), `price_point` (numeric(10,2)), `revenue` (numeric), `cost` (numeric), `units` (numeric). Insert at least 5 rows of sample data (e.g., `('ProductA', 'Market1', 1, 19.99, 100.00, 60.00, 10)`, `('ProductB', 'Market2', 1, 29.99, 150.00, 90.00, 15)`)."  

2. **Backend API**  
   - "Set up a Flask API with endpoints to create, read, update, and delete formulas. Each formula should have a unique name and a JSON definition (e.g., `{ 'type': 'numerical', 'name': 'adjusted_profit', 'expression': [ {'left': 'revenue', 'operator': '-', 'right': 'cost'}, {'left': 'result', 'operator': '+', 'right': 'tax'}, {'left': 'result', 'operator': '-', 'right': 'discount'} ], 'aggregation': 'sum' }`). Store formulas in memory or a simple database table."  

3. **SQL Generation**  
   - "Implement a function in Flask that takes a formula's JSON definition and generates an SQL query. For numerical formulas, handle expressions with multiple elements (e.g., `SELECT SUM(revenue - cost + tax - discount) AS adjusted_profit FROM sales_data`). For categorical formulas, generate a `CASE WHEN` statement (e.g., `SELECT CASE WHEN adjusted_profit > 0 THEN 'Profitable' ELSE 'Loss' END AS status FROM (...)`). Apply the aggregation method (sum or weighted average) as specified."  

4. **Formula Testing**  
   - "Create a Flask endpoint (e.g., `/test_formula`) that takes a generated SQL query, executes it on the PostgreSQL database using a connection library like `psycopg2`, and returns the results in JSON format (e.g., `{ 'results': [{ 'adjusted_profit': 50.00 }], 'error': null }`). Handle connection errors and invalid queries."  

5. **Frontend Formula Builder**  
   - "Create a React component for a visual formula builder. Allow users to select facts (e.g., revenue, cost) from a dropdown, operators (e.g., +, -) from another dropdown, and enter constants in an input field. Support formulas with more than three elements by allowing users to add more expression blocks. Include a dropdown for aggregation methods (sum or weighted average) and a text input for naming the formula. Send the formula JSON to the backend via a POST request to `/formulas`."  

6. **Result Display**  
   - "In the React frontend, add a testing interface with a button to test a selected formula. Fetch results from the `/test_formula` endpoint and display them in a table (e.g., columns: formula name, result). Add a clickable row option to show price point details from the raw data. Include a section to display the generated Scala code in a formatted code block."  

7. **Scala Code Generation**  
   - "Implement a function in Flask that takes the generated SQL query and wraps it in Scala code for Spark SQL execution (e.g., `val result = spark.sql(\"SELECT SUM(revenue - cost + tax - discount) AS adjusted_profit FROM sales_data\")`). Return this code as a string to the frontend for display in the result section."  



---

### 4. Project Rules for AI Coding Agent

```markdown
# Project Rules for Replit Coding Agent

## General Guidelines
- Use the specified tech stack: React for frontend, Flask for backend, PostgreSQL for the database, and Scala for generated production code.
- Add comments to all code explaining the purpose of functions, components, and key logic blocks.
- Follow naming conventions: camelCase for JavaScript/React, snake_case for Python/Flask.
- Handle errors with try-catch blocks or equivalent and return user-friendly messages.

## Frontend (React)
- Use functional components with hooks (e.g., useState, useEffect).
- Implement real-time validation in the formula builder (e.g., check for missing operands).
- Ensure the UI is responsive for desktop and mobile using CSS or a library like Bootstrap.

## Backend (Flask)
- Follow RESTful API design (e.g., GET `/formulas`, POST `/formulas`, etc.).
- Sanitize all user inputs to prevent SQL injection using parameterized queries.
- Log errors and key events (e.g., formula creation) to the console for debugging.

## Database (PostgreSQL)
- Use parameterized queries with libraries like `psycopg2` to avoid SQL injection.
- Define the `price_point` column as `numeric(10,2)` for precision in monetary values.
- Ensure sample data is inserted correctly during setup.

## Code Generation (Scala)
- Generate Scala code compatible with Spark SQL for execution in Databricks.
- Embed the SQL query as a string within the Scala code (e.g., `spark.sql("...")`).
- Ensure the code is syntactically correct and ready for copy-paste use.

## Testing
- Test all Flask endpoints with sample data using tools like Postman before frontend integration.
- Verify SQL queries correctly apply sum and weighted average aggregations.
- Confirm categorical formulas translate to valid `CASE WHEN` statements.

## Performance
- Optimize SQL queries for efficiency on small to medium datasets (e.g., avoid unnecessary subqueries).
- Minimize frontend computations to keep the UI responsive.
```

