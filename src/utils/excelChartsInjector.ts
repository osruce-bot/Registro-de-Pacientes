import JSZip from "jszip";

export interface ChartSeriesInput {
  name: string;
  nameFormula?: string;
  categoriesFormula: string;
  valuesFormula: string;
  categories: string[];
  values: number[];
  colorHex: string; // e.g., "0F172A"
}

export interface NativeChartSpec {
  id: number;
  title: string;
  type: "pie" | "bar" | "col" | "line";
  fromCol: number; // 0-indexed
  fromRow: number; // 0-indexed
  toCol: number; // 0-indexed
  toRow: number; // 0-indexed
  series: ChartSeriesInput[];
  sliceColors?: string[]; // for pie chart points
  showLegend?: boolean;
  showDataLabels?: boolean;
}

function escapeXml(str: string): string {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function buildFontTxPr(sz: number, colorHex: string, bold = false): string {
  return `<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="${sz}"${bold ? ' b="1"' : ""}><a:solidFill><a:srgbClr val="${colorHex}"/></a:solidFill><a:latin typeface="Play"/><a:ea typeface="Play"/><a:cs typeface="Play"/></a:defRPr></a:pPr><a:endParaRPr lang="es-PE"/></a:p></c:txPr>`;
}

function buildChartTitleXml(title: string): string {
  return `<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="1400" b="1"><a:solidFill><a:srgbClr val="0F172A"/></a:solidFill><a:latin typeface="Play"/><a:ea typeface="Play"/><a:cs typeface="Play"/></a:defRPr></a:pPr><a:r><a:rPr lang="es-PE" sz="1400" b="1"><a:solidFill><a:srgbClr val="0F172A"/></a:solidFill><a:latin typeface="Play"/><a:ea typeface="Play"/><a:cs typeface="Play"/></a:rPr><a:t>${escapeXml(title)}</a:t></a:r></a:p></c:rich></c:tx><c:layout/><c:overlay val="0"/></c:title>`;
}

function buildStrRefXml(formula: string, items: string[]): string {
  const pts = items
    .map((item, idx) => `<c:pt idx="${idx}"><c:v>${escapeXml(item)}</c:v></c:pt>`)
    .join("");
  return `<c:strRef><c:f>${escapeXml(formula)}</c:f><c:strCache><c:ptCount val="${items.length}"/>${pts}</c:strCache></c:strRef>`;
}

function buildNumRefXml(formula: string, values: number[]): string {
  const pts = values
    .map((v, idx) => `<c:pt idx="${idx}"><c:v>${Number.isFinite(v) ? v : 0}</c:v></c:pt>`)
    .join("");
  return `<c:numRef><c:f>${escapeXml(formula)}</c:f><c:numCache><c:formatCode>#,##0</c:formatCode><c:ptCount val="${values.length}"/>${pts}</c:numCache></c:numRef>`;
}

function buildSeriesTitleXml(s: ChartSeriesInput): string {
  if (s.nameFormula) {
    return `<c:tx>${buildStrRefXml(s.nameFormula, [s.name])}</c:tx>`;
  }
  return `<c:tx><c:v>${escapeXml(s.name)}</c:v></c:tx>`;
}

function buildPieChartXml(spec: NativeChartSpec): string {
  const s = spec.series[0];
  const palette = spec.sliceColors || ["10B981", "0EA5E9", "0F172A", "EEB709", "EF4444", "6366F1"];
  const dPts = s.categories
    .map((_, idx) => {
      const color = palette[idx % palette.length];
      return `<c:dPt><c:idx val="${idx}"/><c:spPr><a:solidFill><a:srgbClr val="${color}"/></a:solidFill><a:ln w="12700"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:ln></c:spPr></c:dPt>`;
    })
    .join("");

  const dLbls = `<c:dLbls>${buildFontTxPr(1400, "0F172A", true)}<c:dLblPos val="bestFit"/><c:showLegendKey val="0"/><c:showVal val="1"/><c:showCatName val="1"/><c:showSerName val="0"/><c:showPercent val="1"/><c:showBubbleSize val="0"/><c:separator> - </c:separator><c:showLeaderLines val="1"/></c:dLbls>`;

  return `<c:pieChart><c:varyColors val="1"/><c:ser><c:idx val="0"/><c:order val="0"/>${buildSeriesTitleXml(s)}${dPts}${dLbls}<c:cat>${buildStrRefXml(s.categoriesFormula, s.categories)}</c:cat><c:val>${buildNumRefXml(s.valuesFormula, s.values)}</c:val></c:ser><c:firstSliceAng val="0"/></c:pieChart>`;
}

function buildAxesXml(isHorizontalBar: boolean): string {
  const catPos = isHorizontalBar ? "l" : "b";
  const valPos = isHorizontalBar ? "b" : "l";
  const catGrid = "";
  const valGrid = `<c:majorGridlines><c:spPr><a:ln w="6350"><a:solidFill><a:srgbClr val="E2E8F0"/></a:solidFill></a:ln></c:spPr></c:majorGridlines>`;

  const catAx = `<c:catAx><c:axId val="1001"/><c:scaling><c:orientation val="${isHorizontalBar ? "maxMin" : "minMax"}"/></c:scaling><c:delete val="0"/><c:axPos val="${catPos}"/>${catGrid}<c:numFmt formatCode="General" sourceLinked="1"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:spPr><a:ln w="9525"><a:solidFill><a:srgbClr val="CBD5E1"/></a:solidFill></a:ln></c:spPr>${buildFontTxPr(1400, "475569")}<c:crossAx val="1002"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="0"/></c:catAx>`;

  const valAx = `<c:valAx><c:axId val="1002"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="${valPos}"/>${valGrid}<c:numFmt formatCode="#,##0" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:spPr><a:ln w="0"><a:noFill/></a:ln></c:spPr>${buildFontTxPr(1400, "64748B")}<c:crossAx val="1001"/><c:crosses val="autoZero"/><c:crossBetween val="between"/></c:valAx>`;

  return `${catAx}${valAx}`;
}

function buildBarChartXml(spec: NativeChartSpec): string {
  const isHorizontal = spec.type === "bar";
  const barDir = isHorizontal ? "bar" : "col";

  const seriesXml = spec.series
    .map((s, idx) => {
      const dLbls =
        spec.showDataLabels !== false
          ? `<c:dLbls>${buildFontTxPr(1400, "0F172A", true)}<c:showLegendKey val="0"/><c:showVal val="1"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/></c:dLbls>`
          : `<c:dLbls><c:showLegendKey val="0"/><c:showVal val="0"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/></c:dLbls>`;

      return `<c:ser><c:idx val="${idx}"/><c:order val="${idx}"/>${buildSeriesTitleXml(s)}<c:spPr><a:solidFill><a:srgbClr val="${s.colorHex}"/></a:solidFill></c:spPr><c:invertIfNegative val="0"/>${dLbls}<c:cat>${buildStrRefXml(s.categoriesFormula, s.categories)}</c:cat><c:val>${buildNumRefXml(s.valuesFormula, s.values)}</c:val></c:ser>`;
    })
    .join("");

  return `<c:barChart><c:barDir val="${barDir}"/><c:grouping val="clustered"/><c:varyColors val="0"/>${seriesXml}<c:gapWidth val="80"/><c:axId val="1001"/><c:axId val="1002"/></c:barChart>${buildAxesXml(isHorizontal)}`;
}

function buildLineChartXml(spec: NativeChartSpec): string {
  const seriesXml = spec.series
    .map((s, idx) => {
      const showVals = spec.showDataLabels !== false && s.categories.length <= 14 ? "1" : "0";
      const dLbls = `<c:dLbls>${buildFontTxPr(1400, "0F172A", true)}<c:dLblPos val="t"/><c:showLegendKey val="0"/><c:showVal val="${showVals}"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/></c:dLbls>`;
      return `<c:ser><c:idx val="${idx}"/><c:order val="${idx}"/>${buildSeriesTitleXml(s)}<c:spPr><a:ln w="25400"><a:solidFill><a:srgbClr val="${s.colorHex}"/></a:solidFill></a:ln></c:spPr><c:marker><c:symbol val="circle"/><c:size val="6"/><c:spPr><a:solidFill><a:srgbClr val="${s.colorHex}"/></a:solidFill><a:ln w="9525"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:ln></c:spPr></c:marker>${dLbls}<c:cat>${buildStrRefXml(s.categoriesFormula, s.categories)}</c:cat><c:val>${buildNumRefXml(s.valuesFormula, s.values)}</c:val><c:smooth val="0"/></c:ser>`;
    })
    .join("");

  return `<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>${seriesXml}<c:marker val="1"/><c:smooth val="0"/><c:axId val="1001"/><c:axId val="1002"/></c:lineChart>${buildAxesXml(false)}`;
}

function buildChartSpaceXml(spec: NativeChartSpec): string {
  let plotXml = "";
  if (spec.type === "pie") {
    plotXml = buildPieChartXml(spec);
  } else if (spec.type === "line") {
    plotXml = buildLineChartXml(spec);
  } else {
    plotXml = buildBarChartXml(spec);
  }

  const legendXml =
    spec.showLegend !== false
      ? `<c:legend><c:legendPos val="b"/><c:overlay val="0"/>${buildFontTxPr(1400, "334155")}</c:legend>`
      : "";

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <c:date1904 val="0"/>
  <c:lang val="es-PE"/>
  <c:roundedCorners val="0"/>
  <c:chart>
    ${buildChartTitleXml(spec.title)}
    <c:autoTitleDeleted val="0"/>
    <c:plotArea>
      <c:layout/>
      ${plotXml}
    </c:plotArea>
    ${legendXml}
    <c:plotVisOnly val="1"/>
    <c:dispBlanksAs val="gap"/>
  </c:chart>
  <c:spPr>
    <a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill>
    <a:ln w="9525"><a:solidFill><a:srgbClr val="CBD5E1"/></a:solidFill></a:ln>
  </c:spPr>
  ${buildFontTxPr(1400, "1E293B")}
</c:chartSpace>`;
}

function buildDrawingXml(charts: { spec: NativeChartSpec; relId: string }[]): string {
  const anchors = charts
    .map(({ spec, relId }, idx) => {
      const nvId = 100 + idx;
      return `<xdr:twoCellAnchor editAs="oneCell">
    <xdr:from>
      <xdr:col>${spec.fromCol}</xdr:col>
      <xdr:colOff>0</xdr:colOff>
      <xdr:row>${spec.fromRow}</xdr:row>
      <xdr:rowOff>0</xdr:rowOff>
    </xdr:from>
    <xdr:to>
      <xdr:col>${spec.toCol}</xdr:col>
      <xdr:colOff>0</xdr:colOff>
      <xdr:row>${spec.toRow}</xdr:row>
      <xdr:rowOff>0</xdr:rowOff>
    </xdr:to>
    <xdr:graphicFrame macro="">
      <xdr:nvGraphicFramePr>
        <xdr:cNvPr id="${nvId}" name="${escapeXml(spec.title)}"/>
        <xdr:cNvGraphicFramePr/>
      </xdr:nvGraphicFramePr>
      <xdr:xfrm>
        <a:off x="0" y="0"/>
        <a:ext cx="0" cy="0"/>
      </xdr:xfrm>
      <a:graphic>
        <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart">
          <c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="${relId}"/>
        </a:graphicData>
      </a:graphic>
    </xdr:graphicFrame>
    <xdr:clientData/>
  </xdr:twoCellAnchor>`;
    })
    .join("\n  ");

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
  ${anchors}
</xdr:wsDr>`;
}

/**
 * Post-processes an ExcelJS-generated .xlsx buffer to:
 * 1) Replace default Calibri/Arial fonts in xl/styles.xml with "Play"
 * 2) Inject native editable OOXML charts into the specified worksheet (1-indexed)
 */
export async function finalizeWorkbookWithChartsAndPlayFont(
  excelBuffer: ArrayBuffer | Uint8Array,
  targetSheetIndex: number,
  charts: NativeChartSpec[]
): Promise<Uint8Array> {
  const zip = await JSZip.loadAsync(excelBuffer);

  // 1. Ensure default styles.xml uses Play font and 14pt size everywhere
  const stylesFile = zip.file("xl/styles.xml");
  if (stylesFile) {
    let stylesXml = await stylesFile.async("string");
    stylesXml = stylesXml.replace(/<name val="(Calibri|Arial|Segoe UI)"\/>/g, '<name val="Play"/>');
    stylesXml = stylesXml.replace(/<sz val="[^"]+"\/>/g, '<sz val="14"/>');
    zip.file("xl/styles.xml", stylesXml);
  }

  if (charts.length === 0) {
    return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
  }

  // 2. Find next available drawing index and chart index
  let maxDrawingIdx = 0;
  let maxChartIdx = 0;
  zip.forEach((relativePath) => {
    const dMatch = relativePath.match(/^xl\/drawings\/drawing(\d+)\.xml$/);
    if (dMatch) maxDrawingIdx = Math.max(maxDrawingIdx, parseInt(dMatch[1], 10));
    const cMatch = relativePath.match(/^xl\/charts\/chart(\d+)\.xml$/);
    if (cMatch) maxChartIdx = Math.max(maxChartIdx, parseInt(cMatch[1], 10));
  });

  const drawingIdx = maxDrawingIdx + 1;
  const drawingFileName = `drawing${drawingIdx}.xml`;

  // 3. Create chart XMLs and drawing relationships
  const drawingLinks: { spec: NativeChartSpec; relId: string; chartFile: string }[] = [];
  charts.forEach((spec, i) => {
    const cIdx = maxChartIdx + 1 + i;
    const chartFile = `chart${cIdx}.xml`;
    const relId = `rId${i + 1}`;
    zip.file(`xl/charts/${chartFile}`, buildChartSpaceXml(spec));
    drawingLinks.push({ spec, relId, chartFile });
  });

  // 4. Create drawing.xml and drawing.xml.rels
  zip.file(`xl/drawings/${drawingFileName}`, buildDrawingXml(drawingLinks));

  const drawingRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${drawingLinks
    .map(
      (item) =>
        `<Relationship Id="${item.relId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/${item.chartFile}"/>`
    )
    .join("\n  ")}
</Relationships>`;
  zip.file(`xl/drawings/_rels/${drawingFileName}.rels`, drawingRelsXml);

  // 5. Link sheet{targetSheetIndex}.xml.rels -> ../drawings/{drawingFileName}
  const sheetRelsPath = `xl/worksheets/_rels/sheet${targetSheetIndex}.xml.rels`;
  const existingSheetRelsFile = zip.file(sheetRelsPath);
  let nextRelId = "rId1";
  let sheetRelsXml = "";

  if (existingSheetRelsFile) {
    const existing = await existingSheetRelsFile.async("string");
    const ids = Array.from(existing.matchAll(/Id="rId(\d+)"/g)).map((m) => parseInt(m[1], 10));
    const maxId = ids.length > 0 ? Math.max(...ids) : 0;
    nextRelId = `rId${maxId + 1}`;
    const newRelTag = `<Relationship Id="${nextRelId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/${drawingFileName}"/>`;
    sheetRelsXml = existing.replace("</Relationships>", `${newRelTag}</Relationships>`);
  } else {
    sheetRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="${nextRelId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/${drawingFileName}"/>
</Relationships>`;
  }
  zip.file(sheetRelsPath, sheetRelsXml);

  // 6. Insert <drawing r:id="..."/> at exact ECMA-376 position in xl/worksheets/sheet{targetSheetIndex}.xml
  const sheetPath = `xl/worksheets/sheet${targetSheetIndex}.xml`;
  const sheetFile = zip.file(sheetPath);
  if (sheetFile) {
    let sheetXml = await sheetFile.async("string");
    if (!sheetXml.includes("xmlns:r=")) {
      sheetXml = sheetXml.replace(
        "<worksheet ",
        '<worksheet xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" '
      );
    }

    const drawingTag = `<drawing r:id="${nextRelId}"/>`;
    // Must appear before legacyDrawing, legacyDrawingHF, picture, oleObjects, controls, webPublishItems, tableParts, extLst, or </worksheet>
    const insertionCandidates = [
      "<legacyDrawing",
      "<legacyDrawingHF",
      "<picture",
      "<oleObjects",
      "<controls",
      "<webPublishItems",
      "<tableParts",
      "<extLst",
      "</worksheet>",
    ];
    for (const marker of insertionCandidates) {
      if (sheetXml.includes(marker)) {
        sheetXml = sheetXml.replace(marker, `${drawingTag}${marker}`);
        break;
      }
    }
    zip.file(sheetPath, sheetXml);
  }

  // 7. Register overrides in [Content_Types].xml
  const contentTypesFile = zip.file("[Content_Types].xml");
  if (contentTypesFile) {
    let ctXml = await contentTypesFile.async("string");
    const overrides: string[] = [];

    const drawingPart = `/xl/drawings/${drawingFileName}`;
    if (!ctXml.includes(drawingPart)) {
      overrides.push(
        `<Override PartName="${drawingPart}" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`
      );
    }
    drawingLinks.forEach((item) => {
      const chartPart = `/xl/charts/${item.chartFile}`;
      if (!ctXml.includes(chartPart)) {
        overrides.push(
          `<Override PartName="${chartPart}" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>`
        );
      }
    });

    if (overrides.length > 0) {
      ctXml = ctXml.replace("</Types>", `${overrides.join("")}</Types>`);
      zip.file("[Content_Types].xml", ctXml);
    }
  }

  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}
