import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
  StyleSheet,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import {
  approvalSections,
  readProject,
  shareProject,
  openDocument,
} from "../services/projectReport";

function Button({ icon, label, onPress, primary, busy }) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      disabled={busy}
      onPress={onPress}
      style={[s.button, primary && { backgroundColor: "#4A43EC" }]}
    >
      {busy ? (
        <ActivityIndicator color={primary ? "white" : "#4A43EC"} />
      ) : (
        <Ionicons name={icon} size={16} color={primary ? "white" : "#4A43EC"} />
      )}
      <Text style={[s.label, primary && { color: "white" }]}>{label}</Text>
    </TouchableOpacity>
  );
}

export function ProjectActions({ project }) {
  const [busy, setBusy] = useState(false);
  if (!project) return null;
  const editable =
    [
      "draft",
      "pending",
      "pending_verification",
      "in_review",
      "rejected",
    ].includes(project.status) &&
    !["live", "approved"].includes(
      project.overall_approval_status?.toLowerCase(),
    ) &&
    project.lead_stage !== "project_live";
  async function share() {
    setBusy(true);
    try {
      await shareProject(project.id);
    } catch (e) {
      Alert.alert(
        "Could not share project",
        e.message || "Check the uploaded files and try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <View style={[s.row, { marginHorizontal: 20, marginVertical: 8 }]}>
      {editable && (
        <Button
          icon="create-outline"
          label="Edit Project"
          onPress={() =>
            router.push({
              pathname: "/(tabs)/add-project",
              params: {
                projectId: project.id,
                step: "1",
                edit: String(Date.now()),
              },
            })
          }
        />
      )}
      <Button
        primary
        busy={busy}
        icon="logo-whatsapp"
        label={busy ? "Preparing PDF" : "Share Project"}
        onPress={() =>
          Alert.alert(
            "Share " + project.name + "?",
            "The PDF includes contact, bank and legal details and uploaded documents. Only share with trusted recipients." +
              (Platform.OS === "ios"
                ? " Select WhatsApp in the share sheet."
                : ""),
            [
              { text: "Cancel", style: "cancel" },
              { text: "Create PDF", onPress: share },
            ],
          )
        }
      />
    </View>
  );
}

function Attachment({ file }) {
  const [busy, setBusy] = useState(null);
  async function handle(save) {
    if (busy !== null) return;
    setBusy(save);
    try {
      const result = await openDocument(file, save);
      if (result) Alert.alert("Downloaded", result);
    } catch {
      Alert.alert(
        "Cannot open file",
        "Check your connection and make sure a compatible viewer is installed.",
      );
    } finally {
      setBusy(null);
    }
  }
  return (
    <View style={[s.row, { marginTop: 10 }]}>
      <Button
        icon="eye-outline"
        label="View"
        busy={busy === false}
        onPress={() => handle(false)}
      />
      <Button
        icon="download-outline"
        label="Download"
        busy={busy === true}
        onPress={() => handle(true)}
      />
    </View>
  );
}

function Section({ section, initial }) {
  const [open, setOpen] = useState(initial);
  const { name, entries } = section;
  const count = entries.filter((r) => r.file).length;
  const status =
    entries.find((r) => r.path === "Status")?.value ||
    entries.find((r) => r.path === "Approved")?.value;
  return (
    <View style={s.card}>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={[s.row, { alignItems: "center" }]}
        onPress={() => setOpen(!open)}
      >
        <Ionicons name="documents-outline" size={22} color="#4A43EC" />
        <View style={{ flex: 1 }}>
          <Text style={s.heading}>{name}</Text>
          <Text style={s.meta}>
            {count} {count === 1 ? "file" : "files"}
          </Text>
        </View>
        {status && (
          <Text style={s.badge}>
            {status === "Yes"
              ? "Approved"
              : status === "No"
                ? "Not approved"
                : status}
          </Text>
        )}
        <Ionicons
          name={open ? "chevron-up" : "chevron-down"}
          size={18}
          color="#667085"
        />
      </TouchableOpacity>
      {open &&
        (entries.length ? (
          entries.map(({ path, value, file }, i) => (
            <View key={i} style={s.entry}>
              <Text style={s.meta}>{path}</Text>
              <Text selectable style={s.value}>
                {value}
              </Text>
              {file && <Attachment file={file} />}
            </View>
          ))
        ) : (
          <Text style={s.meta}>No details submitted</Text>
        ))}
    </View>
  );
}

export function ProjectApprovals({ projectId }) {
  const [sections, setSections] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!projectId) return;
    let active = true;
    readProject(projectId)
      .then(approvalSections)
      .then((items) => {
        if (active) setSections(items);
      })
      .catch(() => {
        if (active) setSections([]);
      });
    return () => {
      active = false;
    };
  }, [projectId, attempt]);
  if (!projectId)
    return <Text style={s.card}>Select a project to see its approvals.</Text>;
  if (!sections)
    return <ActivityIndicator style={{ margin: 32 }} color="#4A43EC" />;
  if (!sections.length)
    return (
      <View style={s.card}>
        <Text style={s.value}>Could not load approvals.</Text>
        <View style={s.row}>
          <Button
            icon="refresh"
            label="Retry"
            onPress={() => {
              setSections(null);
              setAttempt((n) => n + 1);
            }}
          />
        </View>
      </View>
    );
  return (
    <View style={{ paddingVertical: 12 }}>
      {sections.map((section, i) => (
        <Section key={section.name} section={section} initial={i === 0} />
      ))}
    </View>
  );
}
const s = StyleSheet.create({
  row: { flexDirection: "row", gap: 8 },
  card: {
    marginHorizontal: 18,
    marginBottom: 10,
    padding: 16,
    borderRadius: 16,
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#E5E8F3",
  },
  button: {
    flex: 1,
    paddingVertical: 12,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#EFEEFF",
    borderRadius: 12,
    gap: 6,
  },
  label: { fontWeight: "600", color: "#4A43EC", fontSize: 13 },
  heading: { fontSize: 16, fontWeight: "700", color: "#1A2140" },
  meta: { fontSize: 12, color: "#65708B", marginVertical: 3 },
  badge: {
    maxWidth: "38%",
    backgroundColor: "#EEF0FF",
    color: "#4038BD",
    fontSize: 12,
    padding: 6,
    borderRadius: 8,
  },
  entry: {
    borderTopWidth: 1,
    borderColor: "#EEF0F6",
    marginTop: 10,
    paddingTop: 8,
  },
  value: { fontSize: 14, color: "#172344", lineHeight: 21 },
});
