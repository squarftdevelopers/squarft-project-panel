import * as FS from "expo-file-system/legacy";
import { Platform } from "react-native";
import { projectFormApi } from "./api";

const labels = {
  tncp: "TNCP",
  rera: "RERA",
  rera_id: "RERA number",
  raw_status: "Status",
  is_approved: "Approved",
  ifsc_code: "IFSC",
  jv_details: "Joint venture",
  dev_agreement_details: "Development agreement",
  area_sqft: "Area",
};
export const title = (key) =>
  labels[key] ||
  key
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/^./, (c) => c.toUpperCase());

export async function readProject(id) {
  const { data } = await projectFormApi.getProjectFormResume(id);
  if (!data?.data?.step1) throw Error("Project details unavailable.");
  return data.data;
}

export function rows(data, path = "") {
  if (data == null || data === "") return [];
  if (typeof data !== "object")
    return [
      {
        path,
        value: typeof data === "boolean" ? (data ? "Yes" : "No") : String(data),
      },
    ];
  if (
    data.url ||
    (data.key && (data.mimeType || data.name || data.media_type))
  ) {
    const name =
      data.name || data.label || data.key?.split("/").pop() || "Document";
    return [{ path, value: name, file: data }];
  }
  if (Array.isArray(data))
    return data.flatMap((item, i) => rows(item, path + " " + (i + 1)));
  return Object.entries(data).flatMap(([k, v]) =>
    ["id", "property_id", "sort_order"].includes(k)
      ? []
      : rows(v, [path, title(k)].filter(Boolean).join(" › ")),
  );
}

export function approvalSections(data) {
  const { approvals, bank_account, ...summary } = data.step4;
  const { financial_details, legal_details } = data.step5;
  return Object.entries({
    ...approvals,
    development: summary,
    financial_details,
    legal_details,
    bank_account,
  }).map(([key, item]) => ({ name: title(key), entries: rows(item) }));
}

export async function download(file) {
  if (!/^https?:\/\//i.test(file.url))
    throw Error("This file has no download link.");
  const name = (
    file.name ||
    file.key?.split("/").pop() ||
    file.label ||
    "Document"
  ).replace(/[^\w. -]/g, "_");
  const uri = FS.cacheDirectory + Date.now() + "-" + name;
  const result = await FS.downloadAsync(file.url, uri);
  if (result.status !== 200)
    throw Error("Download failed. Refresh the project and try again.");
  const ext = name.split(".").pop().toLowerCase();
  const type =
    file.mimeType ||
    {
      pdf: "application/pdf",
      png: "image/png",
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
    }[ext] ||
    result.mimeType ||
    "application/octet-stream";
  return { uri, name, type };
}

export async function openDocument(file, save) {
  if (!save && Platform.OS === "ios")
    return require("react-native").Linking.openURL(file.url);
  const { uri, name, type } = await download(file);
  if (!save) {
    if (Platform.OS === "android") {
      await require("expo-intent-launcher").startActivityAsync(
        "android.intent.action.VIEW",
        { data: await FS.getContentUriAsync(uri), flags: 1, type },
      );
    }
    return;
  }
  if (Platform.OS === "android") {
    const saf = FS.StorageAccessFramework;
    const permission = await saf.requestDirectoryPermissionsAsync();
    if (!permission.granted) return;
    const dest = await saf.createFileAsync(permission.directoryUri, name, type);
    await FS.writeAsStringAsync(
      dest,
      await FS.readAsStringAsync(uri, { encoding: "base64" }),
      { encoding: "base64" },
    );
    return "Saved to the selected folder.";
  }
  await require("expo-sharing").shareAsync(uri, {
    mimeType: type,
    dialogTitle: "Save to Files",
  });
}

const escapeHtml = (text) =>
  String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
const headings = [
  "Project & contacts",
  "Property types",
  "Variants & inventory",
  "Development & approvals",
  "Commercial, financial & legal",
  "Media & documents",
];

export async function shareProject(id) {
  const share =
    Platform.OS === "android" ? require("react-native-share").default : null;
  if (share && !(await share.isPackageInstalled("com.whatsapp")).isInstalled)
    throw Error("Install WhatsApp to share this PDF.");
  const data = await readProject(id);
  const variants = new Map(
    data.step3.variants.map((v) => [v.id, v.variant_name]),
  );
  data.step3.units = data.step3.units.map((u) => ({
    ...u,
    variant: variants.get(u.property_id),
  }));
  const attachments = new Map();
  const temp = [];
  try {
    let html = `<!doctype html><html><head><meta charset="utf-8"><style>
    body{font:13px/1.5 sans-serif;color:#182039;margin:32px;overflow-wrap:anywhere}
    header{padding:24px;background:#443ce0;color:white;border-radius:14px}
    h1{margin:6px 0}h2{color:#443ce0;page-break-after:avoid;border-bottom:2px solid #dedcff;padding-bottom:6px}
    div{padding:7px;border-bottom:1px solid #edf0fa;page-break-inside:avoid;white-space:pre-wrap}
    b{display:inline-block;width:47%;vertical-align:top;color:#536080}span{display:inline-block;width:52%}
    img{display:block;max-width:95%;max-height:340px;margin:10px auto}
    </style></head><body><header>SQUAR FT  /  PROJECT PARTNER<h1>${escapeHtml(data.step1.name)}</h1>Confidential · ${new Date().toLocaleDateString()}</header>`;
    for (const [i, heading] of headings.entries()) {
      html += "<h2>0" + (i + 1) + " &nbsp; " + heading + "</h2>";
      const entries = rows(data["step" + (i + 1)]);
      if (!entries.length) html += "<div>No details submitted</div>";
      for (const { path, value, file } of entries) {
        let extra = "";
        if (file) {
          const key = file.key || file.url;
          if (!attachments.has(key)) {
            const local = await download(file);
            temp.push(local.uri);
            const bytes = await FS.readAsStringAsync(local.uri, {
              encoding: "base64",
            });
            if (local.type === "application/pdf" || bytes.startsWith("JVBER")) {
              attachments.set(key, local.uri);
            } else if (
              local.type.startsWith("image/") ||
              /^(iVBOR|\/9j\/)/.test(bytes)
            ) {
              extra =
                '<img src="data:' +
                escapeHtml(local.type) +
                ";base64," +
                bytes +
                '">';
              attachments.set(key, null);
            } else throw Error("Unsupported attachment: " + value);
          }
          if (attachments.get(key)) extra = " (see appendix)";
        }
        html +=
          "<div><b>" +
          escapeHtml(path) +
          "</b><span>" +
          escapeHtml(value) +
          extra +
          "</span></div>";
      }
    }
    const { uri } = await require("expo-print").printToFileAsync({
      html: html + "</body></html>",
      width: 595,
      height: 842,
    });
    temp.push(uri);
    const { PDFDocument } = require("pdf-lib");
    const load = async (path) =>
      PDFDocument.load(
        await FS.readAsStringAsync(path, { encoding: "base64" }),
      );
    const pdf = await load(uri);
    for (const path of attachments.values()) {
      if (!path) continue;
      const source = await load(path);
      for (const page of await pdf.copyPages(source, source.getPageIndices()))
        pdf.addPage(page);
    }
    const url = FS.cacheDirectory + "Squar-FT-Project-" + Date.now() + ".pdf";
    await FS.writeAsStringAsync(url, await pdf.saveAsBase64(), {
      encoding: "base64",
    });
    if (share)
      await share.shareSingle({
        social: share.Social.WHATSAPP,
        url,
        type: "application/pdf",
      });
    else
      await require("expo-sharing").shareAsync(url, {
        mimeType: "application/pdf",
        UTI: "com.adobe.pdf",
      });
  } finally {
    await Promise.all(
      temp.map((uri) =>
        FS.deleteAsync(uri, { idempotent: true }).catch(() => {}),
      ),
    );
  }
}
