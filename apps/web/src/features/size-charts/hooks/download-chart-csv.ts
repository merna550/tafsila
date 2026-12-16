/** Hands a chart to the browser as a CSV file that Excel opens with Arabic intact (browser API, so it lives outside the pure model). */
import { MEASUREMENT_FIELDS, type WorkshopSizeChart } from "@tafsila/schemas";
import { withBom, writeChartCsv } from "@tafsila/utils";

/**
 * Starts a download of the chart: centimetres, one row per measurement, UTF-8 with a byte order mark.
 *
 * @param chart - The chart to export.
 */
export function downloadChartCsv(chart: WorkshopSizeChart): void {
  const text = withBom(writeChartCsv(chart.sizes, chart.sizeOrder, MEASUREMENT_FIELDS));
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${chart.name}.csv`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
