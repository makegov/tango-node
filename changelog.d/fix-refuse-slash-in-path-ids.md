### Fixed

- **An id or code that contains `/`, or is `.` or `..`, is refused before a request goes out**: a method that puts one in the path now rejects with `TangoValidationError`. No id the API accepts contains a slash.
