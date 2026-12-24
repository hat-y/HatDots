# Comment Hygiene Examples

Use these to resolve gray zones. Each example names the gate it hits.

## Delete silently

```apex
// Loop through accounts
for (Account acc : accounts) { ... }

// ===================== HELPERS =====================

// Old version, kept just in case
// List<Contact> cs = [SELECT Id FROM Contact];

// Changed by Juan on 2023-04-02
```

```js
// set loading to true
this.isLoading = true;
```

## Convert to code, then delete

```apex
// amount must never be negative
public static void apply(Decimal amount) { ... }
```
becomes
```apex
public static void apply(Decimal amount) {
    if (amount < 0) {
        throw new IllegalArgumentException('amount must be >= 0');
    }
    ...
}
```
plus a test asserting the exception.

```js
// returns null when the record is not found
```
→ encode in the name (`findRecordOrNull`) or the type/JSDoc `@returns {Record|null}` if public.

## Keep (whitelisted)

Platform / performance constraint (item 3):
```apex
// Query outside the loop: 100 SOQL governor limit per transaction in triggers.
```
Only keep when the code shape is not obviously bulkified; if the loop is plainly bulk-safe, the comment is noise.

Third-party workaround with removal condition (item 2):
```js
// lightning-datatable drops sortedBy on re-render (Salesforce known issue W-1234567).
// Remove when fixed in API 62.0+.
```

Counter-intuitive decision (item 4):
```apex
// without sharing on purpose: the integration user must see records owned by inactive users.
public without sharing class LegacySyncService { ... }
```

Ordering constraint (item 3):
```js
// Must run before connectedCallback subscribes: the message channel drops early events.
```

Public contract (item 1):
```apex
/**
 * @description Invocable used by Flow "Case Escalation". Inputs are positional; do not reorder.
 */
@InvocableMethod(label='Escalate Case')
```

## Keep and report (unverifiable critical warning)

```js
// Do not log the payload: contains DNI and CUIT.
```
If you cannot confirm a test or masking layer covers this, keep it and add to `Comments to review`.

```apex
// Retry 3 times: the ERP endpoint times out under load.
```
Do not replicate this retry elsewhere until someone confirms the ERP issue still exists; report it.

## Not a comment problem

- `TODO` without owner/reference: convert to an issue reference or delete if obsolete; report if unsure.
- Lint-disable directives (`// eslint-disable-next-line ...`): keep; they are configuration, but require a short reason if non-obvious.
