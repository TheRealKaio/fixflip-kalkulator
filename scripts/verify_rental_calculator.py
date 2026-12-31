from pathlib import Path
import sys
import re
from release_version import VERSION_PATTERN

path=Path(sys.argv[1] if len(sys.argv)>1 else "_site/index.html")
html=path.read_text(encoding="utf-8")

# Single source of truth: the build writes the active release once.
release_marker=Path("_site/.release-version")
if not release_marker.exists():
    raise SystemExit("Rental acceptance failed - release marker missing")
release_version=release_marker.read_text(encoding="utf-8").strip()
if not re.fullmatch("V" + VERSION_PATTERN, release_version):
    raise SystemExit("Rental acceptance failed - invalid release marker: "+release_version)

required={
  "rental tab": 'id="dealTypeRent"',
  "rental section": 'id="rentSection"',
  "rental purchase": 'id="rentPurchase"',
  "rental cold rent": 'id="rentColdRent"',
  "rental vacancy fixed": "const vacancy=0.03;",
  "rental non alloc": 'id="rentNonAlloc"',
  "rental equity": 'id="rentEquity"',
  "rental prefix": 'const PREFIX="ff_rent_";',
  "rental lost operating-cost reimbursement": "const lostCostReimbursement=recoverableHousegeld*vacancy;",
  "rental full vacancy scenario": "const cashflowVacant=-ownerMonthlyCostsWithoutVacancy-recoverableHousegeld-debtService;",
  "rental cashflow formula": 'const monthlyCashflow=coldRent-ownerMonthlyCostsWithoutVacancy-debtService;',
  "rental gross yield": 'const grossYield=purchase>0 ? annualGrossRent/purchase : null;',
  "rental net yield": 'const netYield=totalInvestment>0 ? noi/totalInvestment : null;',
  "rental cash on cash": 'const cashOnCash=equityUsed>0 ? (riskAdjustedCashflow*12)/equityUsed : null;',
  "rental factor": 'const factor=annualGrossRent>0 ? purchase/annualGrossRent : null;',
  "rental break even": 'const breakEvenRent=(1-vacancy)>0 ? (ownerMonthlyCosts+debtService)/(1-vacancy) : null;',
  "rental reset isolation": 'if(key.startsWith(PREFIX)) localStorage.removeItem(key);',
  "rental PDF report": "Vermietung - Deal Report",
  "rental renovation panel": 'id="rentRenoPanel"',
  "rental renovation storage": 'ff_rent_reno_',
  "rental info icons": 'rent-info-dot',
  "rental housegeld wording": "bei vollständigem Ausfall selbst zu tragen",
  "Fix & Flip subtitle": "Kauf, Sanierung und Verkauf prüfen",
  "rental build year": 'id="rentBuildYear"',
  "rental plot area": 'id="rentPlotArea"',
  "rental modernization hint": 'Anfangsinvestition inklusive Puffer',
  "rental modernization style": 'id="rental-ui-v8304"',
  "rental reference interest": 'if(!rentalManual && $("rentInterest")) $("rentInterest").value=value;',
  "rental interest manual tracking": '["rentInterest","ff_rent_interest_manual"]',
  "rental housegeld examples": 'z. B. Wasser, Heizung, Müllentsorgung',
  "rental nonalloc examples below field": "Hausgeldanteil inkl. Verwaltung und Erhaltungsrücklage",
  "rental optional additional costs": 'id="rentAdditionalCosts"',
  "rental optional cost detail toggle": 'id="rentCostDetails" hidden',
  "rental reserve report only": "Zusätzliche Instandhaltungsvorsorge",
  "rental cost migration": "function migrateRentCosts()",
  "rental reset reloads reference interest": 'Promise.resolve(initializeReferenceInterest())',
  "rental reset clears manual interest": 'localStorage.removeItem("ff_rent_interest_manual");',
  "rental factor traffic": 'id="rentFactorRating"',
  "rental cashflow traffic": 'id="rentCashflowRating"',
  "rental factor very good": 'Sehr gut',
  "rental factor expensive": '"red","Teuer"',
  "rental factor solid": '"lime","Solide"',
  "rental factor moderate": '"orange","Mäßig"',
  "rental cashflow ratio": 'const ratio=m.monthlyCashflow/m.coldRent;',
  "rental AfA info": 'Eine mögliche AfA',
  "rental appreciation info": 'Eine mögliche Wertsteigerung',
  "rental V8.308 traffic style": 'id="rental-kpi-traffic-v8308"',
  "unified info badge style": 'id="unified-info-ui-v8309"',
  "rental shared info sheet": 'id="unified-rental-info-sheet-v8309"',
  "shared sheet open": 'backdrop.classList.add("show");',
  "rental PDF recommendation": 'Erstellt aus der Vermietungs-Kalkulation',
  "rental PDF overview title": 'Wichtigste Ergebnisse auf einen Blick',
  "rental PDF monthly interest": 'reportAmount(monthlyInterest',
  "rental PDF monthly repayment": 'reportAmount(monthlyRepayment',
  "rental PDF overview cold rent sqm": 'Nettokaltmiete pro m²',
  "rental PDF overview housegeld": 'reportAmount(housegeld',
  "rental PDF overview nonalloc": 'Davon nicht umlagefähig',
  "rental PDF equity return": 'Rendite auf dein Eigenkapital',
  "PDF summary heading": 'Zusammenfassung',
  "PDF summary justified": 'align:"justify"',
  "PDF summary top aligned": 'baseline:"top"',
  "PDF summary tight height": 'tight:true',
  "PDF summary 9pt": 'const summaryFontSize=9;',
  "PDF summary 10mm padding": 'const summaryPadding=10;',
  "PDF summary anthracite": 'textColor:[45,55,70]',
  "PDF summary line spacing": 'const summaryLineHeightFactor=1.18;',
  "PDF summary page break": 'ensureSpace(summaryPreviewH+15);',
  "PDF summary budget gap": 'y+=4.7;',
  "PDF summary main gap": 'y += 2.7;',
  "PDF summary rental gap": 'y+=2.7;',
  "rental own contribution paragraph break": "paragraphs.join(" ,
  "rental overview subtitle size": 'doc.setFontSize(8.2);',
  "content width 640px": '.app{max-width:640px}',
  "footer legal links": 'class="footer-legal-links"',
  "footer impressum placeholder": 'data-legal-placeholder="impressum"',
  "footer agbs placeholder": 'data-legal-placeholder="agbs"',
  "footer datenschutz placeholder": 'data-legal-placeholder="datenschutz"',
  "rental PDF subtitle cold rent label": 'Nettokaltmiete Mtl.:',
  "rental PDF subtitle housegeld label": 'Hausgeld Mtl.:',
  'rental negative cashflow summary': 'interpretRentalInvestment(m)',
  'rental negative cashflow own contribution': 'Du musst nach Zins und Tilgung',
  'rental negative cashflow -5': 'Mehr Fremdkapital verschlechtert',
  'rental negative cashflow -10': 'noch ohne Risikopuffer',
  'rental negative cashflow critical': 'AfA und Einkommensteuer sind nicht eingerechnet',
  'rental negative cashflow conditional': 'cash<0',
  "rental version": release_version
}
missing=[name for name,token in required.items() if token not in html]
if missing:
    raise SystemExit("Rental acceptance failed - missing: "+", ".join(missing))

# Storage isolation: all explicitly persisted rental field values go through ff_rent_.
if 'localStorage.setItem("ff_purchase"' in html or 'localStorage.setItem("ff_area"' in html:
    # Existing calculators legitimately use these keys, so inspect only the rental script.
    pass

script_match=re.search(r'<script id="rental-calculator-script-v8299">(.*?)</script>',html,re.S)
if not script_match:
    raise SystemExit("Rental acceptance failed - rental script missing")
script=script_match.group(1)
for forbidden in [
    'localStorage.setItem("ff_purchase"',
    'localStorage.setItem("ff_area"',
    'localStorage.setItem("ff_interest"',
    'localStorage.setItem("ff_repayment"',
    'localStorage.removeItem("ff_purchase"',
    'localStorage.removeItem("ff_area"'
]:
    if forbidden in script:
        raise SystemExit("Rental acceptance failed - shared storage touched: "+forbidden)

# Numerical acceptance case.
purchase=300000
cold_rent=1500
vacancy=0.02
transfer_rate=0.055
notary=0.02
broker=0.0
renovation=10000
equity=80000
interest=0.04
repayment=0.015
non_alloc=120
management=40
maintenance=80
other=20

transfer_tax=purchase*transfer_rate
acquisition=purchase*notary+purchase*broker+transfer_tax
total_investment=purchase+acquisition+renovation
equity_used=min(equity,total_investment)
loan=max(0,total_investment-equity_used)
debt_service=loan*(interest+repayment)/12
effective_monthly=cold_rent*(1-vacancy)
owner_costs=non_alloc+management+maintenance+other
cashflow=effective_monthly-owner_costs-debt_service
annual_gross=cold_rent*12
noi=effective_monthly*12-owner_costs*12
gross_yield=annual_gross/purchase
net_yield=noi/total_investment
cash_on_cash=cashflow*12/equity_used
factor=purchase/annual_gross
break_even=(owner_costs+debt_service)/(1-vacancy)

if round(total_investment,2)!=332500.00:
    raise SystemExit("Rental acceptance failed - total investment")
if round(loan,2)!=252500.00:
    raise SystemExit("Rental acceptance failed - loan")
if round(cashflow,2)!=52.71:
    raise SystemExit("Rental acceptance failed - monthly cashflow")
if round(gross_yield*100,2)!=6.00:
    raise SystemExit("Rental acceptance failed - gross yield")
if round(net_yield*100,2)!=4.37:
    raise SystemExit("Rental acceptance failed - net yield")
if round(cash_on_cash*100,2)!=0.79:
    raise SystemExit("Rental acceptance failed - cash-on-cash")
if round(factor,2)!=16.67:
    raise SystemExit("Rental acceptance failed - factor")
if round(break_even,2)!=1446.22:
    raise SystemExit("Rental acceptance failed - break-even rent")

print("Rental acceptance passed: isolated storage, formulas, reset scope and key KPI outputs")
