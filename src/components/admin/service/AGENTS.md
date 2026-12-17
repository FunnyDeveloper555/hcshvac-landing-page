# Report architecture
- Buyer/Seller reports use buyer_seller_reports with shared report editor/document in buyerSeller mode; separate list/print paths prevent mixing reports, and printable queries omit internal_notes.
- Right to Repair uses right_to_repair_forms in the shared editor/list/print rightToRepair mode; policy text is snapshotted, and paper signature/date lines stay blank so staff completion is never represented as customer consent.
- Each report kind maps to its own table/list/print path through REPORT_STORES in src/lib/fieldReport.ts (kind prop for decline_reports and warranty_documents); add a kind there instead of branching in the shared editor, list or print page.
