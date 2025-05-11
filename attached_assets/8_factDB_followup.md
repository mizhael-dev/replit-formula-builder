# Formula Builder Database Setup

This document outlines the database structure for the Formula Builder component, detailing the tables, their columns, and the reasoning behind each design choice. The setup includes three main tables: `facts`, `active_mappings`, and `fact_versions`.

---

## Table: `facts`
This table stores the current details of each fact, which are the core data points used for calculations in the Formula Builder.

- **`id` (VARCHAR, PRIMARY KEY)**  
  A unique identifier for each fact, such as `1_core_revenue` or `11_edited_revenue`. It follows a structured format (`<index>_<type>_<internal_name>`):  
  - Ensures uniqueness by combining an auto-incrementing index with type and internal name.  
  - Improves readability by embedding meaningful information (e.g., core or edited, and the fact’s purpose).  
  - Groups related facts for better organization and supports scalability with automatic index increments.

- **`internal_name` (VARCHAR)**  
  The system-used name, like `revenue`. Non-unique to allow multiple versions of the same concept (e.g., core and edited), offering flexibility.

- **`user_friendly_name` (VARCHAR)**  
  A descriptive name for display, such as "Core Revenue". Non-unique to support variations, enhancing user understanding.

- **`calculation` (TEXT)**  
  Stores the SQL-based formula for the fact, e.g., `SUM(sales) - tax`. Defines the computation method for consistency and reproducibility.

- **`is_core` (BOOLEAN)**  
  Indicates if the fact is core (true) or edited (false). Protects core facts from deletion while allowing modifications.

- **`created_at` (TIMESTAMP)**  
  Records when the fact was created. Useful for auditing and tracking data history.

- **`updated_at` (TIMESTAMP)**  
  Tracks the last modification time. Ensures users know the data’s freshness, aiding management.

---

## Table: `active_mappings`
This table ensures each internal name has one active fact for consistent calculations.

- **`internal_name` (VARCHAR, PRIMARY KEY)**  
  The internal name (e.g., `revenue`). As the primary key, it ensures only one active fact per name, avoiding ambiguity.

- **`fact_id` (VARCHAR, FOREIGN KEY to `facts.id`)**  
  References the active fact, like `11_edited_revenue`. Links to the `facts` table for clarity on which fact is used.

- **`mapped_at` (TIMESTAMP)**  
  Logs when the mapping was set or updated. Supports auditing and tracking changes.

- **`mapped_by` (VARCHAR)**  
  Stores the user ID of the person who set the mapping. Provides accountability and transparency.

---

## Table: `fact_versions`
This table tracks historical changes to facts for version control and reversion.

- **`version_id` (INT, PRIMARY KEY, AUTO_INCREMENT)**  
  A unique, auto-incrementing ID for each version. Simplifies sorting and retrieval of historical records.

- **`fact_id` (VARCHAR, FOREIGN KEY to `facts.id`)**  
  Links to the fact, e.g., `1_core_revenue`. Connects versions to their facts for a clear history.

- **`calculation` (TEXT)**  
  Captures the formula at that version, e.g., `SUM(sales)`. Preserves historical computation methods.

- **`user_friendly_name` (VARCHAR)**  
  Stores the name from that version, like "Core Revenue". Completes the snapshot of the fact’s state.

- **`updated_at` (TIMESTAMP)**  
  Marks when the version was created. Sequences changes chronologically.

- **`updated_by` (VARCHAR)**  
  Records the user ID of the changer. Ensures accountability in modifications.

---

## Summary
- **Structured IDs**: Guarantee uniqueness, readability, organization, and scalability.
- **SQL-based Calculations**: Provide precise, reproducible formulas.
- **Active Mappings**: Ensure the correct fact is used for each internal name.
- **Version Tracking**: Maintain a transparent history for auditing and reversion.

This design supports the Formula Builder’s requirements for flexibility, consistency, and traceability, creating a robust system for managing facts and calculations.
