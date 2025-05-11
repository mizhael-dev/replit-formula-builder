## Managing Facts in Formula Builder

### 1. Initial Setup and User Access
- **Step**: The user logs into the frontend of Formula Builder application.
- **Outcome**: The user gains access to the tools and features.

### 2. Viewing and Managing Facts/Formulas
- **Step**: The user navigates to the **Fact List** Page.
- **Action**: The system displays a sortable and filerable table of all facts, showing:
  - Structured IDs (e.g., `1_core_revenue`, `11_edited_revenue`)
  - internal_name (e.g., `revenue`)
  - User-friendly names (e.g., "Core Revenue", "Adjusted Revenue")
  - Calculations (e.g., `sum(sales) - tax`)
- **Features**: The user can filter or search facts by `internal_name` (e.g., `revenue`) or `user_friendly_name`.
- **Outcome**: The user gets a comprehensive view of all available facts and can locate specific ones easily.

### 3. Creating a New Formula
- **Step**: The user clicks **"+ New Formula"** on the Formula Builder Page
- **Action**: A form appears where the user enters:
  - `internal_name` (e.g., `revenue`)
  - `user_friendly_name` (e.g., "Adjusted Revenue")
  - `calculation` (e.g., `sum(sales) - tax`) - This is entered through Formula Builder no code window
- **System Response**: 
  - Generates a unique structured ID (e.g., `11_edited_revenue`).
  - Saves the new fact to the `facts` table in the database.
- **Outcome**: The user receives a success notification, and the new fact appears in the Fact List.

### 4. Editing an Existing Fact
- **Step**: The user selects a fact from the Fact List page or list of facts in side panel of Formula Builder and clicks **"Edit"**.
- **Action**: The **Fact Editor** opens, allowing the user to update:
  - `user_friendly_name`
  - `calculation`
- **System Response**: 
  - Updates the `facts` table with the new values.
  - Logs the previous version in the `fact_versions` table for history tracking.
- **Outcome**: The user is notified of the successful update, and the changes reflect in the Fact List.

### 5. Selecting Active Facts for Internal Names
- **Step**: The user selects a fact from the Fact List or list of facts in side panel of Formula Builder and clicks **"Make Active"**
- **User Input**: The user selects a specific fact (e.g., `11_edited_revenue` for `revenue`) and saves the selection.
- **System Response**: 
  - Updates the `active_mappings` table to reflect the chosen fact as the active one for that `internal_name`.
  - Ensures only one fact is active per `internal_name`.
- **Outcome**: The user receives confirmation of the mapping update, ensuring the selected fact is used in calculations.

### 6. Viewing and Reverting Fact History
- **Step**: The user selects a fact and clicks **"View History"**.
- **Action**: The system displays a list of historical versions from the `fact_versions` table, including timestamps and changes.
- **User Input**: The user selects a version to revert to and confirms the action.
- **System Response**: 
  - Copies the selected version’s `calculation` and `user_friendly_name` back to the `facts` table.
  - Logs the reversion as a new entry in `fact_versions`.
- **Outcome**: The user is notified of the successful reversion, and the fact is updated to the chosen historical state.

### 7. Handling Dependencies and Propagation
- **Step**: The user updates the active fact for an `internal_name`.
- **Action**: The system:
  - Identifies all dependent calculations (e.g., `profit = revenue - cost`) that rely on the changed `internal_name`.
  - Propagates the change to ensure dependent facts use the newly selected active fact.
- **Outcome**: Calculations automatically reflect the updated active fact, maintaining consistency.

### 8. Error Handling and Validation
- **Step**: Occurs during fact creation, editing, or data processing.
- **Action**: The system:
  - Validates `calculation`s to ensure they reference existing `internal_name`s.
  - Checks that all required `internal_name`s have an active fact mapped before processing for Power BI.
- **Outcome**: The user receives frontend alerts for any validation errors or missing mappings, preventing processing failures.

---

## Summary
This application flow enables users to:
- Efficiently manage facts (create, edit, view history).
- Control which facts are active for calculations via mappings.
- Assign facts to placeholders for flexibility.
- Ensure data consistency with dependency propagation and robust error handling.