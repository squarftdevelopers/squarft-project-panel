const assert = require("node:assert/strict");
const test = require("node:test");
const { PDFDocument } = require("pdf-lib");
const source = require("@babel/core").transformFileSync(
  require.resolve("../services/projectReport.js"),
  {
    babelrc: false,
    configFile: false,
    plugins: ["@babel/plugin-transform-modules-commonjs"],
  },
).code;
test("report embeds each uploaded PDF once and targets WhatsApp on Android", async () => {
  const files = {},
    result = {},
    file = { url: "https://example.org/upload", key: "a.pdf", name: "a.pdf" };
  const data = {
    step1: { name: "A <B>" },
    step2: { property_types: [] },
    step3: { variants: [], units: [] },
    step4: {
      approvals: { rera: { is_approved: false, documents: [file] } },
      development_progress: 0,
    },
    step5: { legal_details: {} },
    step6: { media: [file] },
  };
  for (const n of [1, 2]) {
    const pdf = await PDFDocument.create();
    for (let i = 0; i < n; i++) pdf.addPage();
    files[n] = await pdf.saveAsBase64();
  }
  let sent;
  const mocks = {
    "react-native": { Platform: { OS: "android" } },
    "react-native-share": {
      default: {
        isPackageInstalled: async () => ({ isInstalled: true }),
        Social: { WHATSAPP: "whatsapp" },
        shareSingle: (o) => (sent = o),
      },
    },
    "./api": {
      projectFormApi: {
        getProjectFormResume: async () => ({ data: { data } }),
      },
    },
    "expo-file-system/legacy": {
      cacheDirectory: "file://",
      downloadAsync: async (url, uri) => {
        files[uri] = files[2];
        return { status: 200 };
      },
      readAsStringAsync: (k) => files[k],
      writeAsStringAsync: (k, v) => (files[k] = v),
      deleteAsync: async () => {},
    },
    "expo-print": {
      printToFileAsync: ({ html }) => {
        assert(html.includes("A &lt;B&gt;"));
        assert(html.includes(">No<"));
        assert(html.includes(">0<"));
        return { uri: 1 };
      },
    },
  };
  new Function("require", "exports", source)(
    (k) => mocks[k] || require(k),
    result,
  );
  assert.equal(result.approvalSections(data)[0].entries[1].file, file);
  await result.shareProject(1);
  assert.equal(sent.social, "whatsapp");
  assert.equal((await PDFDocument.load(files[sent.url])).getPageCount(), 3);
});
