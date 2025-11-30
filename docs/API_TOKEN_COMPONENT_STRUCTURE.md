# API Token Management - Component Structure

## File Structure

```
pos-saas/
├── app/
│   └── dashboard/
│       └── api-tokens/
│           └── page.tsx                    # Main page
│
├── components/
│   ├── token-generate-dialog.tsx           # Generate token form
│   ├── token-display-dialog.tsx            # Display generated token
│   ├── app-sidebar.tsx                     # Navigation (updated)
│   └── ui/
│       ├── dialog.tsx                      # Base dialog component
│       ├── card.tsx                        # Token list cards
│       ├── badge.tsx                       # Scope/status badges
│       ├── button.tsx                      # Actions
│       ├── alert.tsx                       # Warnings
│       ├── input.tsx                       # Form inputs
│       ├── select.tsx                      # Dropdowns
│       └── skeleton.tsx                    # Loading states
│
├── app/api/tenant/tokens/
│   ├── route.ts                            # POST (generate), GET (list)
│   └── [id]/
│       └── route.ts                        # DELETE (revoke)
│
├── app/api/v1/sync/master/
│   └── route.ts                            # Updated for token auth
│
├── lib/
│   └── api-token.ts                        # Token utilities
│
├── prisma/
│   └── schema.prisma                       # ApiToken model
│
└── docs/
    ├── API_TOKEN_AUTHENTICATION.md         # Developer guide
    ├── API_TOKEN_QUICK_REFERENCE.md        # Quick reference
    ├── API_TOKEN_UI_GUIDE.md               # User guide
    └── API_TOKEN_UI_IMPLEMENTATION.md      # Implementation summary
```

## Component Hierarchy

```
page.tsx (Main Page)
├── Header
│   ├── Title + Icon
│   ├── Description
│   └── Generate Button → Opens TokenGenerateDialog
│
├── Security Alert
│   └── Shield Icon + Warning Text
│
├── Error Alert (conditional)
│   └── Error Message
│
└── Token List Card
    ├── Card Header (Title + Count)
    └── Card Content
        ├── Loading State (Skeletons) OR
        ├── Empty State (Icon + CTA) OR
        └── Token Cards List
            └── For each token:
                ├── Token Header
                │   ├── Name
                │   ├── Expired Badge (conditional)
                │   └── Scope Badge
                ├── Token Details
                │   ├── Created Info
                │   ├── Last Used (conditional)
                │   └── Expiration Info
                └── Revoke Button

TokenGenerateDialog (Opened from Generate Button)
├── Dialog Header
│   ├── Title
│   └── Description
│
├── Form Content
│   ├── Error Alert (conditional)
│   ├── Name Input
│   │   ├── Label
│   │   ├── Input Field
│   │   └── Help Text
│   ├── Scope Select
│   │   ├── Label
│   │   ├── Dropdown
│   │   │   └── Options with descriptions
│   │   └── Help Text
│   ├── Expiration Select
│   │   ├── Label
│   │   ├── Dropdown
│   │   │   └── Duration options
│   │   └── Help Text
│   └── Warning Alert
│       └── One-time display notice
│
└── Dialog Footer
    ├── Cancel Button
    └── Generate Button

TokenDisplayDialog (Opened after successful generation)
├── Dialog Header
│   ├── Title + Icon
│   └── Warning Description
│
├── Content
│   ├── Critical Warning Alert (red)
│   │   └── Save token now message
│   ├── Token Info
│   │   ├── Name Display
│   │   ├── Scope Badge
│   │   └── Expiration Date
│   ├── Token Display Area
│   │   ├── Monospace Token Text (selectable)
│   │   └── Copy Button (with state)
│   ├── Usage Instructions Alert
│   │   ├── How to use
│   │   ├── Security tips
│   │   └── API format
│   └── Example cURL Command
│       └── Code block with actual token
│
└── Dialog Footer
    └── Confirmation Button (changes after copy)
```

## Data Flow

```
User Action Flow:
═══════════════════════════════════════════════════════════════

┌─────────────────┐
│  User clicks    │
│ "Generate Token"│
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Generate Dialog │
│    Opens        │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ User fills form:│
│ - Name          │
│ - Scope         │
│ - Expiration    │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Click "Generate"│
└────────┬────────┘
         │
         ▼
┌─────────────────────────────┐
│ POST /api/tenant/tokens     │
│ {                           │
│   name: "...",             │
│   scope: "...",            │
│   expiresInDays: 365       │
│ }                          │
└────────┬────────────────────┘
         │
         ▼
┌─────────────────────────────┐
│ Backend:                    │
│ 1. Generate random token    │
│ 2. Hash with SHA-256        │
│ 3. Store hash in DB         │
│ 4. Return plaintext token   │
└────────┬────────────────────┘
         │
         ▼
┌─────────────────┐
│ Generate Dialog │
│    Closes       │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Display Dialog  │
│    Opens        │
│ Shows plaintext │
│     token       │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ User copies     │
│     token       │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ User clicks     │
│  "I Have Saved" │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Display Dialog  │
│    Closes       │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Token list      │
│  refreshes      │
└─────────────────┘


Token Usage Flow:
═══════════════════════════════════════════════════════════════

┌─────────────────────────────┐
│ External System             │
│ (POS, Mobile App)          │
└────────┬────────────────────┘
         │
         ▼
┌─────────────────────────────────┐
│ API Request                     │
│ GET /api/v1/sync/master         │
│ Headers:                        │
│   Authorization: Bearer {token} │
└────────┬────────────────────────┘
         │
         ▼
┌─────────────────────────────┐
│ Backend:                    │
│ 1. Extract token from header│
│ 2. Hash token               │
│ 3. Find in DB by hash       │
│ 4. Check expiration         │
│ 5. Check tenant status      │
│ 6. Update lastUsedAt        │
└────────┬────────────────────┘
         │
         ├─────► Valid Token
         │       │
         │       ▼
         │   ┌────────────────┐
         │   │ Return data:   │
         │   │ - Categories   │
         │   │ - Products     │
         │   │ - Customers    │
         │   │ - Inventory    │
         │   └────────────────┘
         │
         └─────► Invalid Token
                 │
                 ▼
             ┌─────────────┐
             │ Return 401  │
             │ Unauthorized│
             └─────────────┘


Revoke Flow:
═══════════════════════════════════════════════════════════════

┌─────────────────┐
│ User clicks     │
│    "Revoke"     │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Confirm dialog  │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ User confirms   │
└────────┬────────┘
         │
         ▼
┌────────────────────────────┐
│ DELETE /api/tenant/tokens  │
│        /{tokenId}          │
└────────┬───────────────────┘
         │
         ▼
┌─────────────────┐
│ Backend:        │
│ 1. Check auth   │
│ 2. Verify owner │
│ 3. Delete token │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Remove from UI  │
│      list       │
└─────────────────┘
```

## State Management

```typescript
// Main Page State
{
  tokens: ApiToken[]           // List of all tokens
  loading: boolean             // Page loading state
  error: string | null         // Error message
  showGenerateDialog: boolean  // Generate dialog visibility
  generatedToken: Token | null // Newly generated token
  deletingId: string | null    // Token being deleted
}

// Generate Dialog State
{
  name: string                 // Token name input
  scope: string               // Selected scope
  expiresInDays: string       // Selected expiration
  loading: boolean            // Submit in progress
  error: string | null        // Form error
}

// Display Dialog State
{
  copied: boolean             // Copy button state
}
```

## Styling & Theme

```
Color Coding:
- Primary: Blue (#3b82f6)
- Success: Green (#10b981)
- Warning: Yellow (#f59e0b)
- Danger: Red (#ef4444)
- Muted: Gray (#6b7280)

Badge Colors:
- sync:read → Secondary (gray)
- sync:write → Default (blue)
- orders:* → Default (blue)
- * → Destructive (red)

Status Indicators:
- Active → Normal background
- Expired → Red tinted background

Interactive States:
- Hover → Accent background
- Loading → Spinner + disabled
- Error → Red alert banner
```

## Responsive Breakpoints

```
Mobile (< 640px):
- Single column layout
- Full-width cards
- Stacked token info
- Larger touch targets

Tablet (640px - 1024px):
- 2-column grid for tokens
- Side-by-side dialogs

Desktop (> 1024px):
- Multi-column layout
- Max-width container
- Side-by-side everything
```

## Key Features

### Security Features
✅ One-time token display
✅ Prominent warnings
✅ Secure copy mechanism
✅ Visual security indicators

### User Experience
✅ Clear call-to-actions
✅ Loading states
✅ Error messages
✅ Empty states
✅ Confirmation dialogs
✅ Inline help text

### Accessibility
✅ Semantic HTML
✅ ARIA labels
✅ Keyboard navigation
✅ Screen reader friendly
✅ Focus management

### Performance
✅ Optimistic updates
✅ Skeleton loaders
✅ Lazy loading
✅ Minimal re-renders
