"""Single registry of the existing browser/reconciliation checks, partitioned by build stage."""
import argparse
import json
import subprocess
import time

# Do not omit checks to shorten CI. Every group is required by the publish job.
GROUPS = {
    'settlement-core': {
        "stage": 'intermediate',
        "commands": [
            'node scripts/test_heating_catalog.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_heating_catalog.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules IMMO_WEBKIT=1 node scripts/verify_settlement_close_focus.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules IMMO_WEBKIT=1 node scripts/verify_demo_tiles.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_settlement_access.cjs',
            'node scripts/test_followup_copy.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_followup_browser.cjs',
            'TEST_WEBKIT=1 NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_followup_browser.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_financing_workbook.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_settlement_master_data.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_settlement_master_editors.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_settlement_form_layout.cjs',
            'TEST_WEBKIT=1 NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_settlement_form_layout.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_settlement_currency_inputs.cjs',
            'IMMO_WEBKIT=1 NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_settlement_currency_inputs.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_contact_migration_browser.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_guest_settlement_session.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_property_financing.cjs',
        ],
    },
    'settlement-data': {
        "stage": 'intermediate',
        "commands": [
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_settlement_demo.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_admin_test_workspace.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_personal_backup_browser.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_portfolio_browser.cjs',
            'TEST_WEBKIT=1 COMPACT_TILES_ONLY=1 NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_portfolio_browser.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_individual_billing_xlsx.cjs',
        ],
    },
    'settlement-and-reports': {
        "stage": 'intermediate',
        "commands": [
            'NODE_PATH=/tmp/nic-browser/node_modules IMMO_PDF_LIB=/tmp/nic-browser/node_modules/pdf-lib/dist/pdf-lib.min.js node scripts/verify_settlement_browser.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_content_section_access.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_media_origin.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_maintenance_browser.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_original_browser.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_admin_hover.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_all_reports.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_pdf_value_columns.cjs',
        ],
    },
    'navigation': {
        "stage": 'final',
        "commands": [
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_shared_dropdowns.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_calendar_picker.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_financing_percent_slider.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_own_market_value.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_own_flip_rate_width.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_flip_financing_equity.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_flip_report_decision.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_download_arrow.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_unified_navigation.cjs',
        ],
    },
    'headings-and-entry': {
        "stage": 'final',
        "commands": [
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_settlement_entry.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_result_headings.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_tile_typography.cjs',
        ],
    },
    'responsive-layout': {
        "stage": 'final',
        "commands": [
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_chart_typography.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_responsive_footer.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_pwa_install.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_calculator_styles.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_desktop_density.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_renovation_area_inputs.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_rent_price_ui.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_calculator_field_display.cjs',
        ],
    },
    'explanations-and-footer': {
        "stage": 'final',
        "commands": [
            'python -m unittest discover -s scripts -p test_calculator_explanations.py',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_calculator_explanations.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_budget_statistics.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_editorial_panorama.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_action_footer_gap.cjs',
            'python scripts/verify_seo_safe_area.py _site',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_requested_mobile_layout.cjs',
        ],
    },
    'ocr': {
        "stage": 'final',
        "commands": [
            'node scripts/test_weg_ocr_reconciliation.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_real_ocr_browser.cjs',
        ],
    },
    'preview': {
        "stage": 'preview',
        "commands": [
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_github_preview.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_financing_pages_preview.cjs',
            'NODE_PATH=/tmp/nic-browser/node_modules node scripts/verify_content_html.cjs',
        ],
    },
}

def matrix():
    return {"include": [{"suite": name, "stage": group["stage"]} for name, group in GROUPS.items()]}

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("suite", choices=["matrix", *GROUPS])
    args = parser.parse_args()
    if args.suite == "matrix":
        print(json.dumps(matrix(), separators=(",", ":")))
        return
    for command in GROUPS[args.suite]["commands"]:
        start = time.monotonic()
        print(f"::group::{command}", flush=True)
        try:
            subprocess.run(command, shell=True, executable="/bin/bash", check=True)
        finally:
            print(f"Elapsed: {time.monotonic() - start:.1f}s", flush=True)
            print("::endgroup::", flush=True)

if __name__ == "__main__":
    main()
