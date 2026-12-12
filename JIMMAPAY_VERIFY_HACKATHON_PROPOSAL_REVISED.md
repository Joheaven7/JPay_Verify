# JIMMAPAY VERIFY
## A trusted campus payment experience using Open Payments and Interledger

**Hackathon proposal | Vendor track | Group 1**  
**Pilot context:** Jimma University, Ethiopia  
**Prepared:** December 2026

> **Project promise:** An order is marked **PAID** only after the vendor-side incoming payment has been independently checked against the order.

### Proposal status key

- **Implemented:** present in the application code and available in the prototype.
- **Implemented, external verification pending:** adapter or workflow exists in code, but has not been verified against a live compatible payment provider.
- **Proposed:** future user research, partner work, compliance steps, or production capability.

The current implementation is a prototype. It does not establish live settlement, Ethiopian provider connectivity, a licence, sandbox admission, or production readiness.

## 1. Executive Summary

JimmaPay Verify is a QR-based campus payment verification platform designed initially for Jimma University. It aims to reduce disputes and queue delays that arise when campus vendors must rely on screenshots or verbal “payment sent” claims. A vendor creates an order and a unique payment request; the student reviews the recipient and amount; and the vendor dashboard displays **PAID** only after the application independently retrieves and checks the vendor-side incoming-payment resource.

The application is built as a Next.js 15 full-stack system using TypeScript, PostgreSQL, Prisma, and the Open Payments SDK. It includes a simulation adapter for demonstrations and a separate Rafiki/Open Payments adapter in code. The simulation can demonstrate the workflow without moving funds. The real adapter has not been verified against a running Rafiki instance or an Ethiopian bank or wallet. Therefore, this proposal presents interoperability as the technical direction and partner-dependent opportunity, not as a live service.

The central design principle is simple: a customer-side success screen, screenshot, or webhook message is not by itself proof that the vendor received the expected payment. A webhook can prompt a fresh server-side check; only a matching vendor resource, amount, asset, reference, completion state, expiry, and unconsumed status can cause the order to become Paid.

The initial field survey included **6 campus vendors and 13 students**. These early conversations surfaced problems worth validating, but the sample is small and not statistically representative. The next phase is controlled usability testing with volunteers, using simulated or test-network funds, followed by technical and commercial discussions with eligible payment partners.

## 2. The Campus Problem and Who We Serve

At a busy cafeteria or stationery counter, a student may show a transfer screenshot while a vendor must decide whether to trust it, check a separate application, delay handing over the order, or risk accepting a payment that has not arrived. A screenshot may be altered, reused, or associated with a pending or failed transfer. Similar friction can affect photocopy services and other campus vendors. Students may also need to move money between accounts or wallets before paying, without a clear view of the complete cost.

The initial survey of **6 vendors and 13 students** is a preliminary signal, not a representative estimate of campus-wide prevalence. It supports further discovery; it does not establish a measured fraud rate, loss amount, or market size.

| User | Need | Proposed value |
|---|---|---|
| Students | Confirm the vendor, amount, and known charges before authorizing a payment | An order-linked QR and clear payment status, with provider consent handled by the wallet |
| Cafeteria and shop vendors | Know whether the expected payment reached the vendor wallet | A vendor-facing order status based on a direct incoming-payment check |
| Campus service operators | Reconcile payment records and investigate disputes | Unique order references and traceable status and verification records |

The first pilot context is Jimma University. Any wider rollout would depend on local partner availability, user feedback, and applicable approvals.

## 3. Solution: How a Payment Works

A vendor creates an order in the vendor interface. The application binds a unique reference, requested amount, asset, vendor wallet, and expiry to the payment request, then presents a QR code for the student. The student scans the code, reviews the vendor and payment details, requests a quote where the selected payment path supports it, and authorizes through the wallet provider. The provider, rather than JimmaPay, handles the user’s authentication and consent.

In a compatible Open Payments flow, a sender-side provider creates a quote and an outgoing payment for a receiver-side incoming-payment resource. The sender and receiver providers must support the required protocol and have a route or settlement arrangement. A QR code cannot make unsupported wallets interoperable by itself.

| Step | Action | Control or result |
|---|---|---|
| 1 | Vendor creates an order and QR | Unique order reference, amount, asset, and expiry are associated with the request |
| 2 | Student scans and reviews | Vendor and requested amount are shown before authorization |
| 3 | Vendor incoming-payment resource is created | The expected payment is associated with the vendor resource |
| 4 | Student requests a quote where supported | Debit and receive values are represented using asset code and scale |
| 5 | Student authorizes through the wallet provider | Provider authentication and consent remain with the provider; JimmaPay should not receive the wallet PIN |
| 6 | Sender provider submits the outgoing payment | This step requires a compatible, configured provider; in the demo it may be simulated |
| 7 | Webhook or user action prompts verification | A webhook is a notification, not settlement evidence by itself |
| 8 | Server re-reads the vendor incoming-payment resource | The verifier checks ownership, resource/order association, received amount against the required minimum, asset, reference when supplied, completion, expiry, and consumption |
| 9 | The order changes status | Paid is recorded only after successful verification; otherwise the order remains pending or receives a non-paid outcome |

The prototype has a simulation adapter with named success and failure scenarios. Simulated outcomes update demo records only; they are not payments or settlement evidence. A real Open Payments adapter is also present in code, but an external-provider integration has not been established or verified. P2P transfers and refunds are not supported by the current adapters.

## 4. Technical Architecture and Safeguards

### Architecture

The application is a **Next.js 15 App Router full-stack system**, not a separate React front end with an Express server. Next.js API Route Handlers call TypeScript services. PostgreSQL stores application records through Prisma. The Open Payments SDK adapter is selected by payment mode; the simulation adapter is isolated from the real-test adapter.

**Stack:** Next.js 15 App Router, TypeScript, PostgreSQL, Prisma ORM, Next.js API Route Handlers, `@interledger/open-payments`, Vitest, JWT-based sessions, and bcryptjs password hashing.

**Protocol roles:** Open Payments defines wallet-address and payment-resource APIs; GNAP (RFC 9635) is used for delegated authorization; Interledger (ILP) is the payment method used by Open Payments today; Rafiki is an implementation of Open Payments components. These are related but distinct parts of the architecture. None of them alone guarantees that two arbitrary wallets can transact: compatible providers, authorization, liquidity or routing, and settlement arrangements are also required.

### Verification and application controls

The verification service queries the vendor incoming-payment resource and evaluates the order and payment records before allowing a Paid transition. The successful claim and order update are performed in a database transaction with conditional updates to reduce duplicate-consumption races. The webhook handler validates a signature, records events, and can trigger verification; an event notification alone does not mark an order Paid. The code also includes role-aware routes, server-side request validation, idempotency support, audit records, password hashing, a payment-state machine, and exact integer minor-unit arithmetic.

These are implemented application controls, not a completed independent security assessment. The current process still needs a security review before a live pilot, including deployment configuration and access-control testing.

### Current implementation boundary

| Capability | Status |
|---|---|
| Student, vendor, and administrator application screens and order workflow | Implemented in the application |
| Payment simulation and demonstration failure scenarios | Implemented; simulated results do not move funds |
| Open Payments/Rafiki SDK adapter | Implemented in code; external provider connection not verified |
| Webhook signature validation and event recording | Implemented in code; provider compatibility and operational reliability need external verification |
| Independent vendor-resource verification and conditional Paid transition | Implemented in code; external provider behavior and production concurrency require further validation |
| Ethiopian PSP/mobile-money integration, live ETB settlement, refunds, and P2P | Proposed or unsupported; not available in the current adapters |

Further work before any real-money use includes partner authorization and end-to-end testing; production secrets management and credential lifecycle review; confirmation of vendor-wallet ownership; SSRF and callback/redirect review; webhook schema, ordering, retry, and durable reconciliation design; operational monitoring and incident response; and independent security testing. Credentials are encrypted in applicable code paths when configured, but this proposal does not claim all deployment credentials are securely managed or that the deployed system has been audited.

## 5. Payment-Cost Transparency: A Practical Student Case

The original proposal used Nib International Bank’s published tariff for transfers from a NIB bank account to Telebirr and other wallets: ETB 5 for transfers up to ETB 500, ETB 10 from ETB 500 to ETB 10,000, and 0.1% above ETB 10,000. The bank states that listed commissions and charges are exclusive of VAT and the disaster-response charge. On that schedule, an ETB 5,000 example falls in the ETB 10 band before those additions. It is an illustration of one bank’s listed transfer fee, not a universal fee or a quote for a JimmaPay transaction.

JimmaPay’s intended value is to show the available recipient, amount, quote, asset/currency, and charges before the student authorizes the payment, where the connected provider supplies those details. Open Payments does not automatically remove bank, wallet, FX, connector, or settlement fees. A direct wallet payment could avoid an unnecessary top-up step only when the selected providers support that route; it does not establish that the student will pay less overall. The prototype’s simulated quote uses an illustrative 1% fee and must never be presented as a provider tariff.

Any savings claim will wait until partner tariffs and actual pilot quotes can be compared on a like-for-like basis, including VAT, any applicable disaster-response charge, FX conversion, and wallet or network charges. [Nib International Bank’s tariff page](https://www.nibbanksc.com/terms-tariffs/) is the source for the example and should be rechecked on the proposal submission date.

## 6. Implementation Plan and Feasibility

The application already provides the basis for a demonstrable prototype: student, vendor, and admin interfaces; QR-linked orders; a payment simulation; quote and authorization flow screens; verification and audit records; and a demonstration environment. The immediate goal is to present and validate this controlled prototype, not to claim production integration.

| Phase | Activities | Exit criteria |
|---|---|---|
| 1. Hackathon prototype | Demonstrate order creation, QR review, simulated authorization, status updates, and verification evidence | One repeatable end-to-end simulation and clearly labeled test conditions; no live funds claimed |
| 2. Usability validation | Test with 2–3 volunteer vendors and student users using simulation or test money; observe comprehension, time, and failure recovery | Findings recorded; key issues prioritized; no unsupported outcome claims |
| 3. Partner and technical feasibility | Engage eligible wallet, bank, or payment partners; confirm compatible Open Payments endpoints, route, asset, fees, authorization, support, and responsibilities | Written confirmation of a feasible test integration and agreed responsibilities before integration work is described as verified |
| 4. Controlled regulated pilot | Prepare the application, consumer safeguards, complaint handling, privacy controls, monitoring, and test plan with an eligible applicant and the regulator as applicable | Required approvals and partner agreements in place before any testing involving live customers or funds |

The current code includes a real-test adapter, but availability of source code is not the same as a connected environment. No specific Ethiopian provider is confirmed as supporting the needed Open Payments interfaces. The prototype should use simulation or a designated test environment only until a partner confirms otherwise.

## 7. Regulatory Alignment, Inclusion and Impact

JimmaPay Verify is a software prototype and does not claim to be a licensed payment instrument issuer, payment system operator, bank, or wallet provider. Any live financial service or customer-funds testing must be scoped with an eligible licensed or otherwise eligible applicant and follow the applicable National Bank of Ethiopia requirements. Admission to a regulatory sandbox, if pursued and granted, is not itself a general operating licence. The NBE Regulatory Sandbox Directive No. FS/01/2026 is a reference for a potential future pathway; the project has not applied for or received sandbox admission.

The system is intended to complement existing payment providers and standards, subject to technical and regulatory fit. Ethiopia’s interoperable QR standard is a relevant reference, but the current application’s QR is an order-linked prototype code; this is not a claim of conformance or certification under the national QR standard.

**Inclusion goals:** Afaan Oromoo, Amharic, and English; clear and large vendor controls; a lightweight experience suitable for constrained connectivity; guidance for first-time digital-payment users; and continued cash acceptance as a complete alternative. These should be validated with campus users. Language support in the application is not evidence that every payment flow has been fully translated or accessibility-tested.

**Expected contribution:** fewer manual checks and clearer reconciliation for vendors; a more transparent payment review for students; and a practical demonstration of interoperable payment concepts. These are intended outcomes to measure, not achieved impact figures. The project aligns in principle with SDG 8 (decent work and local commerce), SDG 9 (industry, innovation, and infrastructure), and SDG 10 (reduced inequalities) through its goals of reliable local commerce, reusable standards, and accessible design.

## 8. Validation Plan and Demonstration

### What the current demo can show

The demo environment supports controlled simulations such as a successful simulated flow, declined authorization, expired quote, partial or wrong amount, wrong vendor, duplicate attempts, and network interruption. Present these as software scenarios. They do not show a transfer between real wallets or settlement over Interledger.

A demonstration should label simulation mode on screen and in narration. Show the order reference and requested amount, obtain simulated consent, then show what the verifier reads and why the order receives its status. Follow with failure cases and emphasize that an incomplete or unverifiable payment remains non-Paid.

### Proposed user and system validation

| Indicator | Proposed target | Measurement |
|---|---|---|
| Scan-to-status time | Under 30 seconds under controlled test conditions | QR scan to final verified status in a connected test environment; separately report simulation timing |
| False Paid status | Zero in the tested cases | Exercise incomplete, mismatched, failed, and pending scenarios; inspect persisted order state |
| Unaided usability | At least 8 of 10 users complete the core task | Observe a balanced set of volunteer students and vendors; report sample and task completion clearly |
| Unintended duplicate submissions | Zero duplicate outgoing submissions in controlled tests | Repeat scans/submissions and inspect idempotency and provider records |
| Order/payment matching | 100% correct in the test set | Compare reference, vendor, amount, asset, and incoming resource for every test case |

All targets are proposed, not achieved results. The initial research sample of 6 vendors and 13 students remains preliminary and should not be combined with the proposed usability-test sample as if it were one study. Record test conditions, failures, and participant counts.

## 9. Risks and Mitigation

| Risk | Mitigation |
|---|---|
| Internet or provider interruption | Keep the order in a pending or not-confirmed state; allow a fresh check when service returns; retain cash as an alternative |
| Fake QR or misleading success screen | Bind the QR to the vendor and order; show transaction details before consent; require direct vendor-side verification before Paid |
| Wrong, partial, duplicate, or delayed payment | Use unique references and idempotency; compare payment details; keep incomplete amounts non-Paid; perform reconciliation and retry design before a live pilot |
| Webhook spoofing, replay, or out-of-order events | Validate signatures and deduplicate stored events in the prototype; complete provider-specific schema, ordering, replay, retry, and operational testing before production |
| Refund or dispute handling | Refunds are unsupported in the current adapters; define complaint ownership, evidence retention, escalation, and any partner-led refund procedure before a pilot |
| Regulatory or provider limits | Treat Ethiopian provider connectivity and sandbox participation as unconfirmed; use test funds only until compatibility, approvals, and responsibilities are documented |
| Data or credential compromise | Minimize retained data; review keys, tokens, access controls, encryption configuration, logging, and incident response; obtain an independent security review before live use |
| Low adoption or accessibility barriers | Conduct vendor and student usability sessions; test the three-language experience and low-bandwidth behavior; preserve cash as an option |
| Misleading fee or interoperability claims | Label illustrative fees and simulated routes; verify live quotes with partners; publish only claims supported by current tariffs and pilot evidence |

## 10. Interdisciplinary Team

The original proposal lists the following Group 1 members. Roles below are proposed workstream allocations and may be refined as the prototype work is assigned. **Gebremariam Bante’s department is to be confirmed.**

| Team member | Department | Proposed contribution |
|---|---|---|
| Hosama Chali | Nursing | User research and accessibility |
| Hassan Mustefa | Nursing | Needs assessment and usability feedback |
| Yohanis Desalegn | Software Engineering | Architecture and API integration |
| Adil Abde | Software Engineering | Interface and technical demo |
| Amanuel Alemu | Computer Science | System logic, data, and integration |
| Robera Melka | Pharmacy | User-centered design and risk input |
| Abdulaziz | Pharmacy | User research and accessibility |
| Ashenafi | Accounting | Fee analysis, reconciliation, and business model |
| Abel Fikadu | Medicine | User research and validation |
| Gebremariam Bante | Department to be confirmed | Cross-functional support and coordination |

The source proposal identifies the team as interdisciplinary; confirm each name’s spelling, department, and preferred role with the members before final submission.

## 11. Why JimmaPay Verify Stands Out

- **Verification before release:** the prototype’s core order-state rule requires a vendor-side incoming-payment check before Paid.
- **Clear separation of proof and notification:** a webhook can trigger a check but is not treated as proof of receipt by itself.
- **Technically grounded interoperability path:** Open Payments, delegated authorization, quotes, and provider-side settlement are described as distinct parts with real compatibility requirements.
- **Honest demonstration boundary:** the simulation is useful for showing expected and failure paths, while remaining clearly separate from actual settlement.
- **Campus-focused and interdisciplinary:** the initial design targets everyday Jimma University purchases and brings software, health, pharmacy, and accounting perspectives together.
- **A measurable next step:** the proposal offers concrete usability and correctness targets that can be tested before partner or production claims are made.

## 12. Our Request

We request the opportunity to demonstrate the current simulation prototype, validate it with campus users using simulated or designated test transactions, and engage eligible financial-sector partners to assess a technically and legally appropriate path to a controlled pilot. We seek mentorship, user-testing access, and partner introductions rather than representing that a live payment service or regulatory approval already exists.

We commit to reporting prototype results honestly, keeping simulation distinct from real settlement, and progressing to live-customer or live-funds testing only after provider compatibility, partner responsibilities, and required approvals are established.

## References

1. National Bank of Ethiopia. *Regulatory Sandbox Directive No. FS/01/2026.* Official directive page: https://nbe.gov.et/files/fs-01-2026/ (consulted for a potential future pathway; no project admission is implied).
2. National Bank of Ethiopia. *Interoperable P2M Payments Using QR Code.* https://nbe.gov.et/wp-content/uploads/2024/04/Interoperable-QR-Standard.pdf (reference only; the prototype QR is not claimed to be certified or conformant).
3. Nib International Bank. *Terms & Tariffs.* https://www.nibbanksc.com/terms-tariffs/ (recheck the applicable schedule and any added charges on submission date).
4. Open Payments. *Payment methods.* https://openpayments.dev/concepts/payments/.
5. Open Payments. *Resources.* https://openpayments.dev/concepts/resources/.
6. Interledger Foundation. *Open Payments.* https://interledger.org/tech/open-payments/.
7. Interledger Foundation. *Rafiki documentation and webhook event references.* https://rafiki.dev/ (check the exact webhook schema and current implementation documentation before integration).
8. Addis Insight, 28 January 2026; Capital Ethiopia, 4 June 2026; Addis Standard, 7 November 2024. These press references appeared in the original proposal without article titles or direct URLs. Confirm exact articles, dates, and relevance or remove them before submission; they are not used here to support technical or regulatory claims.

## Final Pre-Submission Verification Checklist

- [ ] Confirm all team members’ names, spellings, departments, and role allocations; confirm Gebremariam Bante’s department.
- [ ] Confirm whether the latest demo runs in Simulation or a connected test environment, and label it accurately throughout the presentation.
- [ ] Demonstrate only the payment flows that work in the configured environment; do not describe test or simulated outcomes as settlement.
- [ ] Check the live status of each payment adapter and record the provider, environment, supported assets, and date tested.
- [ ] Confirm current NBE regulatory and sandbox requirements with qualified local counsel or the eligible financial-sector partner; do not claim approval or admission unless documented.
- [ ] Recheck Nib’s fee table, VAT, and disaster-response-charge treatment on the submission date; keep the ETB 5,000 example illustrative.
- [ ] Verify all press citations by exact article title, author, date, and URL, or remove the unverified entries.
- [ ] Keep the preliminary 6-vendor/13-student sample labeled non-representative; do not convert it into campus-wide percentages.
- [ ] Present the 30-second, 8-of-10, zero-false-Paid, zero-duplicate, and 100% matching figures as proposed targets until measured.
- [ ] Describe multilingual support and accessibility according to the screens and flows actually tested.
- [ ] Reconfirm that refunds, P2P, live ETB settlement, and named Ethiopian provider integrations are not supported unless the implementation status changes and is externally verified.
- [ ] Review the final deck and proposal for “live,” “production-ready,” “licensed,” “fully encrypted,” “guaranteed savings,” and “interoperable with all wallets” claims; retain only claims supported by evidence.
