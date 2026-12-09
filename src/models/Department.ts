/**
 * A department, from `getDepartment()` and `listDepartments()`, and the `department` expand on agencies and offices.
 *
 * Every field is optional: the shape decides which ones the API returns. The client returns rows as the API sends them.
 */
export interface Department {
  abbreviation?: string | null;
  cgac?: string | null;
  code?: number | null;
  congressional_justification?: string | null;
  description?: string | null;
  name?: string | null;
  website?: string | null;
  [key: string]: unknown;
}
