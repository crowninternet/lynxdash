# Zip Code Default Behavior Fix

## Date: 2025-01-21

## Summary
Fixed the zip code default behavior so that the default value (10036 - New York, NY) only applies to newly created accounts, not existing accounts. Also fixed zip code update functionality in user preferences.

## Problem
- The migration added a `DEFAULT '10036'` constraint to the `zip_code` column, which applied to ALL existing accounts
- Existing accounts were forced to have zip_code = '10036' even if they hadn't set one
- Users couldn't update their zip code in preferences
- Dashboard showed New York weather even when users had their own zip code set in preferences

## Solution

### 1. Migration Update
**File**: `backend/migrations/add_zip_code.sql`
- Removed `DEFAULT '10036'` constraint
- Column now has no default, allowing NULL values
- Existing accounts keep their current value or NULL

### 2. Backend Changes

#### User Model (`backend/src/models/User.js`)
- `User.create()` method explicitly sets `zip_code = '10036'` for new accounts only
- No changes to existing accounts

#### User Routes (`backend/src/routes/user.js`)
- Updated zip code update logic to properly handle empty strings and null values
- Converts empty strings to NULL before saving
- Removed fallback `|| '10036'` in response JSON (returns null instead)

#### Admin Routes (`backend/src/routes/admin.js`)
- Removed fallback `|| '10036'` in response JSON (returns null instead)

#### Cleanup Script (`backend/scripts/fix-existing-zip-codes.js`)
- New script to clear incorrectly set zip codes from existing accounts
- Sets zip_code to NULL for accounts that had the default applied
- Allows existing users to set their own zip code

### 3. Frontend Changes

#### UserSettings Component (`frontend/src/components/UserSettings.jsx`)
- Changed default zip_code from `'85142'` to empty string `''` when user doesn't have one
- Updated zip_code handling to trim whitespace and convert empty strings to null
- Properly sends null to backend when zip code is empty

#### Dashboard Component (`frontend/src/components/Dashboard.jsx`)
- Added `useEffect` hook to reload user profile when settings modal closes
- Updated `handleUserUpdate` to reload full profile after update
- Added console logging for debugging zip_code updates
- Ensures dashboard shows correct weather after zip code update

### 4. Weather Service
- No changes required - already handles null/empty zip_code by defaulting to '10036'
- Backend weather route defaults to `DEFAULT_ZIP = '10036'` when no zip_code provided

## Behavior After Fix

### New Accounts
- Automatically get `zip_code = '10036'` (New York, NY) when created
- Can change it in user preferences
- If removed, defaults to NULL and weather widget shows New York

### Existing Accounts
- Keep their current zip_code value (if set)
- If zip_code is NULL, can set it in preferences
- Weather widget defaults to New York if zip_code is NULL/empty

### User Preferences
- Users can now update their zip code
- Empty values are properly converted to NULL
- Dashboard automatically refreshes after settings close
- Weather widget immediately reflects the new zip code

## Testing
1. Create a new account → Should have zip_code = '10036'
2. Update zip code in preferences → Should save correctly
3. Clear zip code → Should be set to NULL, weather shows New York
4. Existing accounts → Can update their zip code without issues
5. Dashboard → Should refresh and show correct weather after settings close

## Files Changed
- `backend/migrations/add_zip_code.sql`
- `backend/src/models/User.js`
- `backend/src/routes/user.js`
- `backend/src/routes/admin.js`
- `backend/scripts/fix-existing-zip-codes.js` (new)
- `frontend/src/components/UserSettings.jsx`
- `frontend/src/components/Dashboard.jsx`


