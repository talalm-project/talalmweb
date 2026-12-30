import React, { useEffect, useRef, useState } from "react";
import { Button, Modal } from "react-bootstrap";
import AdminContent from "./commons/AdminContent";
import { fetchModelSettings, saveModelSettings, testGeneration, testEmbedding, testFileEmbedding } from "./services/ModelSettingsService";

const sections = {
  generation: {
    title: "Inference",
    example: "http://host.docker.internal:8080/v1/chat/completions",
    limits: [["context_window_tokens", "Context window (tokens)", 4096, 512], ["default_output_tokens", "Default output (tokens)", 1024, 1]]
  },
  embedding: {
    title: "Embeddings",
    example: "http://host.docker.internal:8081/v1/embeddings",
    limits: [["chunk_size", "Chunk size (characters)", 1200, 1], ["chunk_overlap", "Overlap (characters)", 120, 0]]
  }
};

const errorText = (error) => {
  const data = error.response?.data;
  return data?.message || data?.model_settings?.[0] || data?.generation?.[0] || data?.embedding?.[0] ||
    data?.file?.[0] || data?.prompt?.[0] || data?.input?.[0] || "Could not complete the request. Check the server and try again.";
};

const EndpointForm = ({ section, settings, busy, run, onSave }) => {
  const { title, example, limits } = sections[section];
  const saved = settings.configuration?.[section];
  const [fields, setFields] = useState(() => ({
    endpoint: saved?.endpoint || "", model: saved?.model || "", api_key: "",
    ...Object.fromEntries(limits.map(([key, , value]) => [key, saved?.[key] ?? value]))
  }));
  const [clearKey, setClearKey] = useState(false);
  const [prompt, setPrompt] = useState("Explain what a notebook is in one sentence.");
  const [file, setFile] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const alert = useRef(null);
  const generation = section === "generation";
  const changedHost = saved?.api_key_set && saved.endpoint !== fields.endpoint;
  const dirty = !saved || clearKey || fields.api_key || Object.keys(fields).some(key => key !== "api_key" && fields[key] !== saved[key]);

  useEffect(() => {
    if (feedback?.error) alert.current?.focus();
  }, [feedback]);

  const change = (key, value) => {
    setFields(current => ({ ...current, [key]: value }));
    setFeedback(null);
  };

  const save = (confirmed = false) => run(async () => {
    setFeedback(null);
    const payload = { ...fields };
    if (clearKey) payload.api_key = null;
    else if (!fields.api_key) delete payload.api_key;
    setConfirm(null);
    try {
      const { data } = await saveModelSettings({ revision: settings.revision, [section]: payload, confirm_reindex: confirmed });
      onSave(data);
      setFields(current => ({ ...current, api_key: "" }));
      setClearKey(false);
      setFeedback({ message: title + " settings saved." });
    } catch (error) {
      const impact = error.response?.data?.impact;
      if (impact) setConfirm(impact);
      else setFeedback({ error: errorText(error) });
    }
  });

  const test = (withFile = false) => run(async () => {
    setFeedback(null);
    try {
      const { data } = await (withFile ? testFileEmbedding(file) : generation ? testGeneration(prompt) : testEmbedding(prompt));
      const message = withFile ? data.records.length + " chunks embedded." :
        generation ? data.response.choices[0].message.content : data.dimensions + " dimensions returned.";
      setFeedback({ message });
    } catch (error) {
      setFeedback({ error: errorText(error) });
    }
  });

  const field = (key, label, type, props = {}) => (
    <div className="mb-3" key={key}>
      <label className="form-label" htmlFor={section + key}>{label}</label>
      <input id={section + key} type={type} className="form-control" value={fields[key]} required={key !== "api_key"}
        onChange={event => change(key, type === "number" && event.target.value ? Number(event.target.value) : event.target.value)} {...props} />
    </div>
  );

  return (
    <div className="col-12 col-lg-6">
      <fieldset className="border rounded p-3 h-100" disabled={busy}>
        <legend className="h5 d-flex align-items-center justify-content-between gap-2">
          {title}
          <span className={"badge fs-6 " + (saved ? "text-bg-success" : "text-bg-secondary")}>{saved ? "Configured" : "Setup required"}</span>
        </legend>
        <form onSubmit={event => { event.preventDefault(); save(); }}>
          {field("endpoint", "Endpoint URL", "url", { placeholder: example })}
          {field("model", "Model ID", "text")}
          {field("api_key", "API key (optional)", "password", {
            disabled: clearKey, autoComplete: "new-password", required: Boolean(changedHost && !clearKey),
            placeholder: saved?.api_key_set ? "Key saved" : "Leave blank for public servers"
          })}
          {saved?.api_key_set && <div className="form-check mb-3">
            <input className="form-check-input" id={section + "clear"} type="checkbox" checked={clearKey} onChange={e => setClearKey(e.target.checked)} />
            <label className="form-check-label" htmlFor={section + "clear"}>Remove saved key</label>
            {changedHost && <p className="form-text">Enter a new key or remove the saved key for this URL.</p>}
          </div>}
          <div className="row">
            {limits.map(([key, label, , min], index) => <div key={key} className="col-12 col-sm-6">
              {field(key, label, "number", { min, max: index ? fields[limits[0][0]] - 1 : undefined })}
            </div>)}
          </div>
          {!generation && settings.embedding && <p>Detected dimensions: {settings.embedding.dimensions}</p>}
          <button className="btn btn-primary" type="submit">Save {title.toLowerCase()}</button>
        </form>
        {saved && <div className="border-top mt-3 pt-3">
          <label className="form-label" htmlFor={section + "prompt"}>Test input</label>
          <textarea id={section + "prompt"} className="form-control mb-2" rows={2} value={prompt} onChange={e => setPrompt(e.target.value)} />
          {dirty && <p className="form-text">Save your changes before testing.</p>}
          <button className="btn btn-outline-primary" disabled={Boolean(dirty) || !prompt.trim()} onClick={() => test()}>Test {title.toLowerCase()}</button>
          {!generation && <div className="mt-3">
            <label htmlFor="embedding-file" className="form-label">Test with a document</label>
            <input type="file" id="embedding-file" className="form-control mb-2" accept=".pdf,.txt,.xlsx,.pptx,.docx" onChange={e => setFile(e.target.files[0])} />
            <button className="btn btn-outline-primary" disabled={Boolean(dirty) || !file} onClick={() => test(true)}>Test file</button>
          </div>}
        </div>}
        {feedback?.error && <div ref={alert} tabIndex={-1} role="alert" className="alert alert-danger mt-3">{feedback.error}</div>}
        {feedback?.message && <div role="status" className="alert alert-success text-break mt-3">{feedback.message}</div>}
      </fieldset>
      <Modal show={!!confirm} onHide={() => setConfirm(null)} centered>
        <Modal.Header closeButton><Modal.Title>Rebuild notebook embeddings?</Modal.Title></Modal.Header>
        <Modal.Body>This will reindex {confirm?.files} files across {confirm?.notebooks} notebooks. Automatic retrieval will pause until indexing finishes.</Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setConfirm(null)}>Cancel</Button>
          <Button onClick={() => save(true)}>Save and reindex</Button>
        </Modal.Footer>
      </Modal>
    </div>
  );
};

const ModelSettingsPanel = () => {
  const [settings, setSettings] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const run = async (action) => {
    setBusy(true);
    try { await action(); } finally { setBusy(false); }
  };

  useEffect(() => {
    fetchModelSettings().then(({ data }) => setSettings(data)).catch(err => setError(errorText(err)));
  }, []);

  const pending = (settings?.files?.pending || 0) + (settings?.files?.processing || 0);
  useEffect(() => {
    if (!pending) return;
    const timer = window.setInterval(() => {
      fetchModelSettings().then(({ data }) => setSettings(current => ({ ...current, files: data.files }))).catch(() => {});
    }, 5000);
    return () => window.clearInterval(timer);
  }, [pending]);

  return <AdminContent title="Global models">
    {error && <div className="alert alert-danger" role="alert">{error}</div>}
    {(!settings && !error || busy) && <p role="status">Working…</p>}
    {settings?.can_edit && <>
      <p>Use full OpenAI-compatible URLs. These settings apply to everyone. In Docker, use host.docker.internal for servers on this machine.</p>
      <div className="row g-3">
        {Object.keys(sections).map(section => <EndpointForm key={section} {...{section, settings, busy, run}} onSave={setSettings} />)}
      </div>
      <p className="form-text mt-2" role="status">{pending} files pending or processing · {settings.files?.failed || 0} failed</p>
    </>}
    {settings && !settings.can_edit && <p>Inference: {settings.generation?.name || "Not configured"} · Embeddings: {settings.embedding?.name || "Not configured"}</p>}
  </AdminContent>;
};

export default ModelSettingsPanel;
