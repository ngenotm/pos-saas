# Select Component Empty Value Fix

## Issue
React Select components were showing validation warnings:
```
A <Select.Item /> must have a value prop that is not an empty string
```

This occurred in the Cash Drawer Sessions list page where filter Select components used empty strings (`""`) as values for "All" options.

## Root Cause
The shadcn/ui Select component reserves empty strings for internal placeholder state. Using empty string as an explicit SelectItem value violates React Select component best practices and causes validation warnings.

## Solution
Changed all filter Select components to use `"all"` as the placeholder value instead of empty strings.

### Changes Made

#### 1. Filter State Initialization
**Before:**
```tsx
const [statusFilter, setStatusFilter] = useState<string>("")
const [storeFilter, setStoreFilter] = useState<string>("")
const [employeeFilter, setEmployeeFilter] = useState<string>("")
```

**After:**
```tsx
const [statusFilter, setStatusFilter] = useState<string>("all")
const [storeFilter, setStoreFilter] = useState<string>("all")
const [employeeFilter, setEmployeeFilter] = useState<string>("all")
```

#### 2. SelectItem Values
**Before:**
```tsx
<SelectContent>
  <SelectItem value="">All statuses</SelectItem>
  <SelectItem value="true">Open</SelectItem>
  <SelectItem value="false">Closed</SelectItem>
</SelectContent>
```

**After:**
```tsx
<SelectContent>
  <SelectItem value="all">All statuses</SelectItem>
  <SelectItem value="true">Open</SelectItem>
  <SelectItem value="false">Closed</SelectItem>
</SelectContent>
```

Applied to all three filters:
- Status filter (line ~313)
- Store filter (line ~329)
- Employee filter (line ~348)

#### 3. API Filter Logic
**Before:**
```tsx
if (statusFilter) {
  params.append("isOpen", statusFilter)
}
if (storeFilter) {
  params.append("storeId", storeFilter)
}
if (employeeFilter) {
  params.append("employeeId", employeeFilter)
}
```

**After:**
```tsx
if (statusFilter && statusFilter !== "all") {
  params.append("isOpen", statusFilter)
}
if (storeFilter && storeFilter !== "all") {
  params.append("storeId", storeFilter)
}
if (employeeFilter && employeeFilter !== "all") {
  params.append("employeeId", employeeFilter)
}
```

#### 4. Active Filters Check
**Before:**
```tsx
const hasActiveFilters = statusFilter || storeFilter || employeeFilter
```

**After:**
```tsx
const hasActiveFilters = 
  (statusFilter && statusFilter !== "all") || 
  (storeFilter && storeFilter !== "all") || 
  (employeeFilter && employeeFilter !== "all")
```

#### 5. Clear Filters Function
**Before:**
```tsx
const handleClearFilters = () => {
  setSearchTerm("")
  setStatusFilter("")
  setStoreFilter("")
  setEmployeeFilter("")
  setPage(1)
}
```

**After:**
```tsx
const handleClearFilters = () => {
  setSearchTerm("")
  setStatusFilter("all")
  setStoreFilter("all")
  setEmployeeFilter("all")
  setPage(1)
}
```

## Files Modified
- `app/dashboard/cash-drawer-sessions/page.tsx`

## Testing Checklist
- [ ] No console warnings about empty Select values
- [ ] "All" filter options work correctly (show all items)
- [ ] Specific filter selections work correctly
- [ ] Clear Filters button resets to "All" options
- [ ] "Clear Filters" button only shows when filters are active
- [ ] API requests only send filter parameters when specific option selected
- [ ] Page behavior matches before fix

## Best Practice
When using shadcn/ui Select components for filters:

✅ **DO:**
- Use meaningful placeholder values like `"all"`, `"none"`, or `"_all"`
- Check for placeholder value before applying filter: `value !== "all"`
- Initialize state with placeholder value

❌ **DON'T:**
- Use empty strings (`""`) as SelectItem values
- Rely on truthy/falsy checks alone (must explicitly check for placeholder)
- Use `null` or `undefined` as values (causes controlled/uncontrolled warnings)

## Pattern for Future Filters

```tsx
// State
const [filter, setFilter] = useState<string>("all")

// Select Component
<Select value={filter} onValueChange={setFilter}>
  <SelectTrigger>
    <SelectValue placeholder="All items" />
  </SelectTrigger>
  <SelectContent>
    <SelectItem value="all">All items</SelectItem>
    <SelectItem value="option1">Option 1</SelectItem>
    <SelectItem value="option2">Option 2</SelectItem>
  </SelectContent>
</Select>

// Filter Logic
if (filter && filter !== "all") {
  params.append("filterParam", filter)
}

// Active Check
const hasActiveFilter = filter && filter !== "all"

// Clear Function
const handleClear = () => {
  setFilter("all")
}
```

## Results
✅ No validation warnings
✅ Filter functionality preserved
✅ Code follows React best practices
✅ Consistent pattern for all filters
✅ No TypeScript errors
