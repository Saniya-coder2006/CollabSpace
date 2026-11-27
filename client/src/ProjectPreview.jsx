
import { useState } from "react";

function ProjectPreview({
  projectName,
  previewUrl,
  onClose,
}) {
  const [refreshKey, setRefreshKey] = useState(0);

  return (
    <div style={overlayStyle}>
      <div style={headerStyle}>
        <div>
          <strong>{projectName || "Live Preview"}</strong>
          <span style={statusStyle}>
            ● Preview
          </span>
        </div>

        <div style={actionsStyle}>
          <button
            onClick={() => setRefreshKey((key) => key + 1)}
            style={buttonStyle}
          >
            ↻ Refresh
          </button>

          <button
            onClick={onClose}
            style={closeButtonStyle}
          >
            ✕ Close
          </button>
        </div>
      </div>

      {previewUrl ? (
        <iframe
          key={refreshKey}
          title={`${projectName || "Project"} Preview`}
          src={previewUrl}
          style={iframeStyle}
        />
      ) : (
        <div style={errorStyle}>
          Preview URL is missing. Please run your project again.
        </div>
      )}
    </div>
  );
}

const overlayStyle = {
  position: "fixed",
  inset: 0,
  zIndex: 99999,
  display: "flex",
  flexDirection: "column",
  background: "#0d1117",
};

const headerStyle = {
  minHeight: "58px",
  padding: "12px 18px",
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  color: "white",
  background: "#161b22",
  borderBottom: "1px solid #30363d",
  gap: "12px",
};

const statusStyle = {
  marginLeft: "12px",
  color: "#3fb950",
  fontSize: "12px",
};

const actionsStyle = {
  display: "flex",
  gap: "10px",
};

const buttonStyle = {
  padding: "8px 14px",
  border: "1px solid #30363d",
  borderRadius: "6px",
  background: "#21262d",
  color: "white",
  cursor: "pointer",
};

const closeButtonStyle = {
  ...buttonStyle,
  background: "#da3633",
  border: "none",
};

const iframeStyle = {
  flex: 1,
  width: "100%",
  border: "none",
  background: "white",
};

const errorStyle = {
  color: "white",
  padding: "30px",
};

export default ProjectPreview;
