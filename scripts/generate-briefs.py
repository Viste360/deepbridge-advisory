"""Run from the repo root with Python 3, ReportLab and Node. Optionally pass a ZIP path."""
from contextlib import nullcontext
import io
import json
from pathlib import Path
import re
import subprocess
import sys
import zipfile

from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import simpleSplit
from reportlab.pdfgen import canvas

roles = json.loads(subprocess.check_output([
    "node", "--experimental-strip-types", "--input-type=module", "-e",
    'import { opportunities } from "./shared/opportunities.ts"; console.log(JSON.stringify(opportunities))'
]))
briefs = re.findall(r'outcome: "([^"]+)",\s+experience: "([^"]+)"',
                    Path("src/components/AutomotiveOpportunities.tsx").read_text())
assert len(briefs) == 3 * len(roles) == 18

work = {
    "planning": [
        "Test a capacity check with planners on one line. Document how they can resolve conflicting orders before releasing the schedule.",
        "Erproben Sie mit der Disposition an einer Linie eine Kapazitätsprüfung. Halten Sie fest, wie sich Konflikte vor der Freigabe des Plans lösen lassen.",
        "Pruebe un control de capacidad en una línea con el equipo de planificación. Documente cómo resolver conflictos antes de liberar las órdenes.",
    ],
    "quality": [
        "Agree a verification plan with production and quality. Use results from the next batch to show whether the corrective action worked.",
        "Erarbeiten Sie mit Fertigung und Qualität einen Prüfplan. Zeigen Sie anhand der nächsten Charge, ob die Korrekturmaßnahme greift.",
        "Acuerde un plan de verificación con producción y calidad. Muestre con los datos del siguiente lote si la medida correctiva ha funcionado.",
    ],
    "lean": [
        "Pilot a new handover between assembly and the warehouse. Compare error rates and agree a routine the next shift can use.",
        "Erproben Sie die neue Übergabe zwischen Montage und Lager. Vergleichen Sie die Fehlerquoten und legen Sie den Ablauf für die Folgeschicht fest.",
        "Pruebe el nuevo traspaso entre montaje y almacén. Compare la tasa de errores y acuerde un procedimiento que pueda usar el turno siguiente.",
    ],
    "pmo": [
        "Build a single test readiness plan with the six leads. Show unresolved dependencies, owners and the decisions needed to start testing.",
        "Erstellen Sie mit den sechs Teilprojektleitungen einen gemeinsamen Plan für den Testbeginn mit offenen Punkten, Zuständigkeiten und notwendigen Entscheidungen.",
        "Prepare con los responsables de las seis áreas un plan común que indique qué falta, quién lo resolverá y qué decisiones permiten iniciar las pruebas.",
    ],
    "bi": [
        "Deliver a tested Power BI measure and a short KPI definition that explains the SAP source, exclusions and how to reconcile the figures.",
        "Erstellen Sie eine geprüfte Kennzahl in Power BI. Dokumentieren Sie SAP-Quelle, Ausnahmen und den Abgleich der Werte mit dem Fachbereich.",
        "Entregue una medida validada en Power BI y una ficha del indicador con la fuente SAP, las exclusiones y la forma de conciliar las cifras.",
    ],
    "scm": [
        "Pilot a daily shortage review with the plant. Define when to escalate a risk, who contacts the supplier and how the team confirms recovery.",
        "Testen Sie mit dem Werk eine tägliche Fehlteilrunde. Klären Sie, wann ein Risiko eskaliert wird, wer den Lieferanten anspricht und wie die Versorgung geprüft wird.",
        "Pruebe una revisión diaria de faltantes con la planta. Defina cuándo escalar el riesgo, quién contacta con el proveedor y cómo confirmar la reposición.",
    ],
}

W, H = A4
ink, navy, muted, teal, mint, white = "#102939", "#071722", "#385262", "#006960", "#59E0CB", "#FFFFFF"
left = 39
width = W - left * 2
out = Path("public/briefs")
out.mkdir(parents=True, exist_ok=True)
logo = "public/brand/deepbridge-logo-light.png"


def document(lang, pages):
    k = ("en", "de", "es").index(lang)

    def t(en, de, es):
        return (en, de, es)[k]

    title = t("Automotive transformation", "Transformation im Automobilbau", "Transformación en automoción")
    base = "https://deepbridgeadvisory.com" + ("" if lang == "en" else "/" + lang)
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4, invariant=1, lang=lang)
    c.setAuthor("DeepBridge Advisory")
    c.setTitle(title + " | DeepBridge Advisory")

    def box(x, y, w, h, color):
        c.setFillColor(HexColor(color))
        c.rect(x, y, w, h, stroke=0, fill=1)

    def text(x, y, label, size=11.6, color=ink, face="Helvetica", limit=width):
        assert c.stringWidth(label, face, size) <= limit + .01, label
        c.setFillColor(HexColor(color))
        c.setFont(face, size)
        c.drawString(x, y, label)

    def block(y, label, size=11.6, leading=15.3, margin=0, color=ink):
        for line in simpleSplit(label, "Helvetica", size, width - margin * 2):
            text(left + margin, y, line, size, color, limit=width - margin * 2)
            y -= leading
        return y

    def section(y, label, body):
        text(left, y, label, 15, teal, "Helvetica-Bold")
        return block(y - 21, body) - 13

    for idx in pages:
        item = roles[idx]
        ref, role = item["reference"], item["role"]
        subject, output = item[lang], work[role][k]
        problem, experience = briefs[idx * 3 + k]
        url = f"{base}/contact?type=consultant&role={role}&assignments={ref}#contact-form"
        c.bookmarkPage(ref)
        c.addOutlineEntry(subject, ref)
        box(0, H - 181, W, 181, navy)
        c.drawImage(logo, left, H - 54, 158, 31.6, mask="auto")
        text(W - left - 93, H - 42, f"{ref}   /   {lang.upper()}", 9.5, white, "Helvetica-Bold", 93)
        box(left, H - 73, 22, 2, mint)
        text(left + 30, H - 76, title.upper(), 10, mint, "Helvetica-Bold")
        text(left, H - 119, subject, 36, white, "Times-Roman")
        text(left, H - 150, t("Germany, mainly on site     /     Proposed start in March 2027",
                              "Deutschland, überwiegend vor Ort     /     Geplanter Start im März 2027",
                              "Alemania, principalmente presencial     /     Inicio previsto en marzo de 2027"), 12, white)
        box(0, H - 184, W, 3, mint)
        y = section(H - 219, t("The challenge at the plant", "Aufgabe im Werk", "El reto en planta"), problem)
        y = section(y, t("What your consultancy could deliver", "Ihr möglicher Beitrag", "Qué podría aportar su consultoría"), output)
        y = section(y, t("Relevant experience", "Erfahrung im Projektteam", "Experiencia relevante"), experience)
        languages = t("English B2 or above, ideally C1. ", "Englisch ab B2, möglichst C1. ", "Inglés B2 como mínimo, preferiblemente C1. ")
        languages += {
            "pmo": t("German B2 or C1 strongly preferred.", "Deutsch B2 oder C1 besonders erwünscht.", "Muy recomendable alemán B2 o C1."),
            "bi": t("Strong BI specialists can work in English alone.", "Bei sehr guten BI-Kenntnissen reicht Englisch aus.", "Con experiencia sólida en BI puede bastar el inglés."),
        }.get(role, t("German B2 or C1 is an advantage.", "Deutsch B2 oder C1 von Vorteil.", "Se valora el alemán B2 o C1."))
        y = block(y + 8, languages, 10.9, 14, color=muted) - 15
        y = section(y, t("The proposed programme", "Vorgesehenes Programm", "Programa previsto"), t(
            "DeepBridge would coordinate six workstreams with the plant. We expect an initial audit of about three months. Depending on the findings, implementation could take a further 18 months or more.",
            "DeepBridge würde sechs Arbeitspakete mit dem Werk koordinieren. Für das erste Audit planen wir rund drei Monate. Je nach Ergebnis kann die Umsetzung mindestens 18 weitere Monate dauern.",
            "DeepBridge coordinaría seis áreas con la planta. Prevemos unos tres meses de diagnóstico inicial. Según los resultados, la implantación podría durar al menos otros 18 meses."))
        assert y > 235, (ref, lang, y)
        box(left, 107, width, 134, "#EAF5F2")
        box(left, 107, 3, 134, "#0E9D8F")
        text(left + 16, 215, t("Independent consulting", "Selbstständige Zusammenarbeit", "Consultoría independiente"), 14, teal, "Helvetica-Bold")
        end = block(195, t(
            "You contract and invoice as an independent consultant or through your consulting firm. We agree scope, fees and duration separately. Before starting, you must arrange and maintain your own professional indemnity and public liability insurance. DeepBridge does not provide this cover.",
            "Sie schließen den Vertrag als Selbstständige oder über Ihre Beratungsfirma und rechnen selbst ab. Umfang, Honorar und Dauer vereinbaren wir gesondert. Sie sorgen vor Projektbeginn und während des Einsatzes selbst für Ihre Berufs- und Betriebshaftpflichtversicherung. DeepBridge stellt diesen Versicherungsschutz nicht bereit.",
            "Contrata y factura como profesional autónomo o a través de su consultora. Acordamos por separado el alcance, los honorarios y la duración. Debe contratar antes del inicio y mantener durante el proyecto sus propios seguros de responsabilidad civil profesional y de explotación. DeepBridge no proporciona estas coberturas."), 11.4, 15.6, margin=16)
        assert end > 98, (ref, lang, end)
        cta = t("Introduce your consultancy", "Beratung vorstellen", "Presente su consultoría")
        box(left, 46, 220, 40, navy)
        text(left + 15, 62, cta, 11.8, white, "Helvetica-Bold", 175)
        c.setLineWidth(1.5)
        c.setStrokeColor(HexColor(mint))
        c.lines([(left+191, 61, left+201, 71), (left+192, 71, left+201, 71), (left+201, 62, left+201, 71)])
        c.linkURL(url, (left, 46, left+220, 86), relative=0)
        text(left + 241, 68, t("View all six workstreams", "Alle sechs Arbeitspakete", "Ver las seis áreas de trabajo"), 11.4, teal, "Helvetica-Bold")
        text(left + 241, 52, "deepbridgeadvisory.com" + ("/" + lang if k else "") + "/opportunities", 10.6, muted)
        c.linkURL(base + "/opportunities", (left+236, 45, W-left, 86), relative=0)
        c.showPage()
    c.save()
    return buf.getvalue()


with zipfile.ZipFile(sys.argv[1], "w", zipfile.ZIP_DEFLATED) if len(sys.argv) > 1 else nullcontext() as archive:
    for locale in ("en", "de", "es"):
        combined = document(locale, range(len(roles)))
        (out / f"automotive-{locale}.pdf").write_bytes(combined)
        if archive:
            for i, item in enumerate(roles):
                archive.writestr(f"{locale.upper()}/{item['reference']}-{locale}.pdf", document(locale, [i]))
