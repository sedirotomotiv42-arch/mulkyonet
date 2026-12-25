# Security Summary

**Reviewed Files**: 14 (`firestore.rules`, `firebase-blueprint.json`, `firebase-applet-config.json`, `.github/workflows/deploy.yml`, `src/lib/firebase.ts`, `src/lib/firestoreStore.ts`, `src/App.tsx`, `src/components/LoginScreen.tsx`, `src/components/DashboardView.tsx`, `src/components/PropertyDetailView.tsx`, `src/components/NotesView.tsx`, `src/components/FormerTenantsView.tsx`, `src/utils/excelExport.ts`, `index.html`)
**Issues Resolved**: 2 (plus external/manual follow-ups listed below)

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Excel Cell Formula Injection | `src/utils/excelExport.ts` | 25 | User-entered text (`tenantName`, `note`, `description`, `serialNo`, fixture names) was exported directly to `.xlsx` cells without neutralizing leading `=`, `+`, `-`, `@`, tab, or CR characters. | Medium | Fixed | Added `safeCellText()` to prefix dangerous leading characters with `'` across all exported sheets while preserving live numeric summary formulas. |
| Profile Email & Archive Field Lock | `firestore.rules` | 131, 256 | User profile creation/update did not explicitly bind `email` to `request.auth.token.email`, and `formerTenants` update did not redundantly assert `propertyId` immutability. | Low | Fixed | Required `incoming().email == request.auth.token.email` on create (or `existing().email` on update) and explicitly locked `incoming().propertyId == existing().propertyId` on archive updates. |
| Dependency Advisory (`xlsx@0.18.5`) | `package.json` | 24 | `bun audit` reported 2 advisories in `xlsx@0.18.5` (Prototype Pollution / ReDoS affecting parsing of untrusted spreadsheets). Our app only exports/writes `.xlsx` and never parses uploaded files. | Low (export-only) | Needs Follow-Up | Consider migrating later to `exceljs` or the official SheetJS `0.20.x` release outside npm if file *import* is ever added. |
| External Hosting Hardening | Firebase / Google Cloud Console | — | Restricting the public Firebase web API key by HTTP referrer and optionally locking Firestore to a single owner email are console-side steps outside repository code. | Medium | Needs Follow-Up | Add HTTP referrer restrictions for your GitHub Pages / custom domain in Google Cloud Console, enable Email/Password only if needed, and optionally enable App Check. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Database Access Control | `firestore.rules` | Default-deny catch-all at root; every read/list/write requires verified sign-in and strict ownership (`request.auth.uid == userId` and `email_verified == true`). |
| Cross-User & Query Protection | `firestore.rules` | Every `allow list` verifies `resource.data.ownerId == request.auth.uid`; queries are scoped with `where('ownerId', '==', uid)` and bounded with `limit(...)`. |
| Payload Bounds & Anti-Tampering | `firestore.rules`, `src/lib/firestoreStore.ts` | Strict `hasAll`/`hasOnly` field lists, `affectedKeys().hasOnly(...)` on updates, server `request.time` timestamps, immutable `ownerId`/`createdAt`, bounded strings/numbers/arrays matching `firebase-blueprint.json`. |
| Safe Rendering (No Raw HTML) | `src/` | Verified zero uses of `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `document.write`, `eval`, or `new Function`. |
| Minimal Secrets Surface | `.gitignore`, `.github/workflows/deploy.yml` | No private API keys or backend secrets exist in the repo; GitHub Actions workflow uses minimal permissions (`contents: read`, `pages: write`, `id-token: write`). |
| Excel Macro Safety | `src/data/vbaTemplates.ts` | `BasitMulkTakip.bas` is 100% pure 7-bit ASCII (zero encoding corruption), balanced, and contains no external network calls. |

## PoC Verification

### Excel Cell Formula Injection
#### Summary
| Field | Value |
|---|---|
| Issue Type | Excel Formula Injection |
| Impact | Medium |
| Affected File | `src/utils/excelExport.ts:25` |
| Test Scenario | `tenantName = "=SUM(1,1)"`, `tenantNote = "+CMD|test"`, `note = "@malicious"` exported via `buildSimpleExcelWorkbook()` |

#### How It Was Fixed
Added `safeCellText()` which prefixes any non-numeric text starting with `=`, `+`, `-`, `@`, `\t`, or `\r` (except standalone `"-"`) with an apostrophe `'`, forcing spreadsheet software to treat it as plain text.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Malicious strings enter `buildSimpleExcelWorkbook()` | Received in `tenantName`, `tenantNote`, and `note` |
| 2 | Passed through `safeCellText()` before `aoa_to_sheet()` | Prefixed with leading `'` (`'=SUM(1,1)`, `'+CMD|test`, `'@malicious`) |
| 3 | Verified by unit test in `src/utils/excelExport.test.ts` | **Handled Safely** |

#### Conclusion
**Fix Verified** - User-supplied strings can no longer be interpreted as formulas when exported to `.xlsx`.

### Profile Email Binding & Archive Immutability
#### Summary
| Field | Value |
|---|---|
| Issue Type | Authorization / Data Integrity Hardening |
| Impact | Low |
| Affected File | `firestore.rules:131,256` |
| Test Scenario | Attempting to create `/users/{uid}` with a spoofed `email` not matching `request.auth.token.email`, or updating `propertyId` on `formerTenants/{id}` |

#### How It Was Fixed
Added `incoming().email == request.auth.token.email` on create (`|| incoming().email == existing().email` on update) and explicit `incoming().propertyId == existing().propertyId` on `formerTenants` updates.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Write request reaches `/users/{uid}` or `/users/{uid}/formerTenants/{id}` | Auth and schema checks execute first |
| 2 | `email` mismatch or `propertyId` mutation is evaluated | Rejected before commit |
| 3 | Linted via `@firebase/eslint-plugin-security-rules` and deployed via `DeployRules` | **Handled Safely** |

#### Conclusion
**Fix Verified** - Profile emails and archived tenant property links cannot be spoofed or altered by clients.
