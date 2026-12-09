/**
 * A department, from `getDepartment()` and `listDepartments()`, and the `department` expand on agencies and offices.
 *
 * Every field is optional: the shape decides which ones the API returns. The client parses dates to `Date` and returns decimals as strings.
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
