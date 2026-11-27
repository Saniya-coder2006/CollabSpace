
import { useEffect, useMemo, useState } from "react";
import Editor from "@monaco-editor/react";
import ProjectPreview from "./ProjectPreview";
import "./ProjectWorkspace.css";

const API_URL = "http://localhost:5000/api";
const SERVER_URL = "http://localhost:5000";

const starterFiles = [
  {
    file_name: "src/App.jsx",
    content: `function App() {
  return (
    <div>
      <h1>My First CollabSpace Project 🚀</h1>
      <p>Start building your project!</p>
    </div>
  );
}

export default App;`,
  },
  {
    file_name: "src/main.jsx",
    content: `import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);`,
  },
  {
    file_name: "src/styles.css",
    content: `body {
  margin: 0;
  font-family: Arial, sans-serif;
}

h1 {
  text-align: center;
}`,
  },
  {
    file_name: "index.html",
    content: `<!DOCTYPE html>
<html>
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>CollabSpace Project</title>
  </head>

  <body>
    <div id="root"></div>
  </body>
</html>`,
  },
];

function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem("collabspaceUser")) || {};
  } catch {
    return {};
  }
}

function getFileLanguage(fileName) {
  const extension = fileName.split(".").pop().toLowerCase();

  const languages = {
    js: "javascript",
    jsx: "javascript",
    ts: "typescript",
    tsx: "typescript",
    css: "css",
    html: "html",
    json: "json",
    md: "markdown",
    py: "python",
    java: "java",
    cs: "csharp",
    cpp: "cpp",
    c: "c",
  };

  return languages[extension] || "plaintext";
}

function getFileIcon(fileName) {
  const name = fileName.toLowerCase();

  if (name.endsWith(".jsx")) return "⚛️";
  if (name.endsWith(".js")) return "🟨";
  if (name.endsWith(".css")) return "🎨";
  if (name.endsWith(".html")) return "🌐";
  if (name.endsWith(".json")) return "📦";
  if (name.endsWith(".md")) return "📝";
  if (name.endsWith(".py")) return "🐍";
  if (name.endsWith(".java")) return "☕";

  return "📄";
}

function buildTree(files) {
  const root = [];

  files.forEach((file) => {
    const parts = file.file_name.split("/");
    let current = root;

    parts.forEach((part, index) => {
      const isFile = index === parts.length - 1;

      let existing = current.find((item) => item.name === part);

      if (!existing) {
        existing = {
          name: part,
          path: parts.slice(0, index + 1).join("/"),
          type: isFile ? "file" : "folder",
          children: [],
        };

        current.push(existing);
      }

      if (!isFile) {
        current = existing.children;
      }
    });
  });

  const sortTree = (items) => {
    items.sort((a, b) => {
      if (a.type !== b.type) {
        return a.type === "folder" ? -1 : 1;
      }

      return a.name.localeCompare(b.name);
    });

    items.forEach((item) => {
      if (item.type === "folder") {
        sortTree(item.children);
      }
    });
  };

  sortTree(root);

  return root;
}

function TreeNode({
  node,
  level = 0,
  expandedFolders,
  toggleFolder,
  openFile,
  activeFile,
}) {
  const isExpanded = expandedFolders[node.path];

  if (node.type === "folder") {
    return (
      <div>
        <button
          className="tree-item folder-item"
          style={{ paddingLeft: `${12 + level * 16}px` }}
          onClick={() => toggleFolder(node.path)}
        >
          <span className="tree-arrow">
            {isExpanded ? "▾" : "▸"}
          </span>
          <span>{isExpanded ? "📂" : "📁"}</span>
          <span className="tree-name">{node.name}</span>
        </button>

        {isExpanded &&
          node.children.map((child) => (
            <TreeNode
              key={child.path}
              node={child}
              level={level + 1}
              expandedFolders={expandedFolders}
              toggleFolder={toggleFolder}
              openFile={openFile}
              activeFile={activeFile}
            />
          ))}
      </div>
    );
  }

  return (
    <button
      className={`tree-item file-item ${
        activeFile === node.path ? "active-file" : ""
      }`}
      style={{ paddingLeft: `${30 + level * 16}px` }}
      onClick={() => openFile(node.path)}
    >
      <span>{getFileIcon(node.name)}</span>
      <span className="tree-name">{node.name}</span>
    </button>
  );
}

function formatMessageTime(dateValue) {
  if (!dateValue) return "";

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ProjectWorkspace({
  project,
  memberCount,
  onBack,
}) {
  const currentUser = getCurrentUser();

  const currentUserId =
    currentUser.id ||
    currentUser.user_id ||
    currentUser.userId ||
    null;

  const currentUserName =
    currentUser.name ||
    currentUser.username ||
    currentUser.email ||
    "You";

  const [files, setFiles] = useState([]);
  const [activeFile, setActiveFile] = useState("");
  const [openTabs, setOpenTabs] = useState([]);
  const [code, setCode] = useState("");
  const [saved, setSaved] = useState(true);

  const [expandedFolders, setExpandedFolders] = useState({});

  const [newFileName, setNewFileName] = useState("");
  const [showNewFileInput, setShowNewFileInput] = useState(false);

  const [chatMessages, setChatMessages] = useState([]);
  const [chatText, setChatText] = useState("");
  const [chatSending, setChatSending] = useState(false);

  const [terminalMessage, setTerminalMessage] = useState(
    "Ready. Open a file to start coding."
  );

  const [showPreview, setShowPreview] = useState(false);
  const [previewUrl, setPreviewUrl] = useState("");
  const [runningProject, setRunningProject] = useState(false);

  const fileTree = useMemo(() => buildTree(files), [files]);

  // ============================================================
  // LOAD PROJECT FILES
  // ============================================================

  useEffect(() => {
    if (!project?.id) return;

    loadFiles();
  }, [project?.id]);

  const loadFiles = async () => {
    try {
      const response = await fetch(
        `${API_URL}/projects/${project.id}/files`
      );

      const data = await response.json();

      if (data.success && data.files?.length > 0) {
        setFiles(data.files);

        const firstFile = data.files[0].file_name;

        setActiveFile(firstFile);
        setOpenTabs([firstFile]);
        setCode(data.files[0].content || "");

        const folders = {};

        data.files.forEach((file) => {
          const parts = file.file_name.split("/");

          for (let i = 1; i < parts.length; i++) {
            folders[parts.slice(0, i).join("/")] = true;
          }
        });

        setExpandedFolders(folders);

        return;
      }

      // Create starter files if project has no files.
      for (const file of starterFiles) {
        await fetch(`${API_URL}/projects/${project.id}/files`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            file_name: file.file_name,
            content: file.content,
          }),
        });
      }

      const refreshed = await fetch(
        `${API_URL}/projects/${project.id}/files`
      );

      const refreshedData = await refreshed.json();

      if (refreshedData.success) {
        setFiles(refreshedData.files);

        if (refreshedData.files.length > 0) {
          const firstFile = refreshedData.files[0].file_name;

          setActiveFile(firstFile);
          setOpenTabs([firstFile]);
          setCode(refreshedData.files[0].content || "");
        }
      }
    } catch (error) {
      console.error("Error loading project files:", error);
      setTerminalMessage("✕ Unable to load project files.");
    }
  };

  // ============================================================
  // LOAD CHAT ONCE
  // ============================================================

  useEffect(() => {
    if (!project?.id) return;

    loadChat();
  }, [project?.id]);

  const loadChat = async () => {
    try {
      const response = await fetch(
        `${API_URL}/projects/${project.id}/messages`
      );

      const data = await response.json();

      if (data.success) {
        setChatMessages(data.messages || []);
      }
    } catch (error) {
      console.error("Error loading chat:", error);
    }
  };

  // ============================================================
  // OPEN FILE
  // ============================================================

  const openFile = (fileName) => {
    const selectedFile = files.find(
      (file) => file.file_name === fileName
    );

    if (!selectedFile) return;

    setActiveFile(fileName);
    setCode(selectedFile.content || "");
    setSaved(true);

    setOpenTabs((previousTabs) => {
      if (previousTabs.includes(fileName)) {
        return previousTabs;
      }

      return [...previousTabs, fileName];
    });
  };

  // ============================================================
  // CLOSE TAB
  // ============================================================

  const closeTab = (fileName) => {
    const index = openTabs.indexOf(fileName);

    const remainingTabs = openTabs.filter(
      (tab) => tab !== fileName
    );

    setOpenTabs(remainingTabs);

    if (activeFile === fileName) {
      if (remainingTabs.length === 0) {
        setActiveFile("");
        setCode("");
        return;
      }

      const nextTab =
        remainingTabs[index] ||
        remainingTabs[index - 1] ||
        remainingTabs[0];

      openFile(nextTab);
    }
  };

  // ============================================================
  // CHANGE CODE
  // ============================================================

  const handleCodeChange = (value) => {
    setCode(value ?? "");
    setSaved(false);
  };

  // ============================================================
  // SAVE FILE
  // ============================================================

  const saveFile = async () => {
    if (!activeFile) return false;

    try {
      setTerminalMessage(`Saving ${activeFile}...`);

      const response = await fetch(
        `${API_URL}/projects/${project.id}/files`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            file_name: activeFile,
            content: code,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Save failed");
      }

      setFiles((previousFiles) =>
        previousFiles.map((file) =>
          file.file_name === activeFile
            ? {
                ...file,
                content: code,
                updated_at: new Date().toISOString(),
              }
            : file
        )
      );

      setSaved(true);
      setTerminalMessage(`✓ ${activeFile} saved successfully.`);

      return true;
    } catch (error) {
      console.error("Save error:", error);
      setTerminalMessage(`✕ Could not save ${activeFile}.`);

      return false;
    }
  };

  // ============================================================
  // KEYBOARD SAVE
  // ============================================================

  const handleEditorMount = (editor, monaco) => {
    editor.addCommand(
      monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS,
      () => {
        saveFile();
      }
    );
  };

  // ============================================================
  // NEW FILE
  // ============================================================

  const createNewFile = async () => {
    const fileName = newFileName.trim();

    if (!fileName) return;

    if (files.some((file) => file.file_name === fileName)) {
      setTerminalMessage("⚠️ A file with this name already exists.");
      return;
    }

    try {
      const response = await fetch(
        `${API_URL}/projects/${project.id}/files`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            file_name: fileName,
            content: "",
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to create file");
      }

      const newFile = data.file;

      setFiles((previousFiles) => [...previousFiles, newFile]);

      setNewFileName("");
      setShowNewFileInput(false);

      const folders = {};
      const parts = fileName.split("/");

      for (let i = 1; i < parts.length; i++) {
        folders[parts.slice(0, i).join("/")] = true;
      }

      setExpandedFolders((previous) => ({
        ...previous,
        ...folders,
      }));

      openFile(fileName);

      setTerminalMessage(`✓ Created ${fileName}`);
    } catch (error) {
      console.error("Create file error:", error);
      setTerminalMessage("✕ Could not create file.");
    }
  };

  // ============================================================
  // DELETE FILE
  // ============================================================

  const deleteFile = async (fileName) => {
    const confirmed = window.confirm(
      `Delete "${fileName}"?`
    );

    if (!confirmed) return;

    try {
      const response = await fetch(
        `${API_URL}/projects/${project.id}/files/${encodeURIComponent(
          fileName
        )}`,
        {
          method: "DELETE",
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Delete failed");
      }

      setFiles((previousFiles) =>
        previousFiles.filter(
          (file) => file.file_name !== fileName
        )
      );

      setOpenTabs((previousTabs) =>
        previousTabs.filter((tab) => tab !== fileName)
      );

      if (activeFile === fileName) {
        const remainingFile = files.find(
          (file) => file.file_name !== fileName
        );

        if (remainingFile) {
          openFile(remainingFile.file_name);
        } else {
          setActiveFile("");
          setCode("");
        }
      }

      setTerminalMessage(`✓ Deleted ${fileName}`);
    } catch (error) {
      console.error("Delete file error:", error);
      setTerminalMessage("✕ Could not delete file.");
    }
  };

  // ============================================================
  // FOLDER TOGGLE
  // ============================================================

  const toggleFolder = (folderPath) => {
    setExpandedFolders((previous) => ({
      ...previous,
      [folderPath]: !previous[folderPath],
    }));
  };

  // ============================================================
  // RUN PROJECT
  // ============================================================

  const runProject = async () => {
    if (!project?.id || runningProject) return;

    setRunningProject(true);
    setTerminalMessage("▶ Saving project files...");

    try {
      // Save the currently edited file before building.
      if (!saved && activeFile) {
        const saveResponse = await fetch(
          `${API_URL}/projects/${project.id}/files`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              file_name: activeFile,
              content: code,
            }),
          }
        );

        const saveData = await saveResponse.json();

        if (!saveResponse.ok || !saveData.success) {
          throw new Error(
            saveData.message || "Could not save the current file."
          );
        }

        setFiles((previousFiles) =>
          previousFiles.map((file) =>
            file.file_name === activeFile
              ? {
                  ...file,
                  content: code,
                  updated_at: new Date().toISOString(),
                }
              : file
          )
        );

        setSaved(true);
      }

      setTerminalMessage("⚙ Building your project with Vite...");

      // Ask the backend to build the saved project.
      const response = await fetch(
        `${API_URL}/preview/${project.id}/run`,
        {
          method: "POST",
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Project could not be built."
        );
      }

      if (!data.previewUrl) {
        throw new Error("Preview URL was not returned by the server.");
      }

      const fullPreviewUrl = `${SERVER_URL}${data.previewUrl}`;

      setPreviewUrl(fullPreviewUrl);
      setTerminalMessage("✓ Project built successfully!");
      setShowPreview(true);

    } catch (error) {
      console.error("Run project error:", error);
      setTerminalMessage(`✕ ${error.message}`);
    } finally {
      setRunningProject(false);
    }
  };

  // ============================================================
  // CLOSE PREVIEW
  // ============================================================

  const closePreview = () => {
    setShowPreview(false);
    setTerminalMessage("Preview closed.");
  };

  // ============================================================
  // SEND CHAT MESSAGE
  // ============================================================

  const sendMessage = async () => {
    const message = chatText.trim();

    if (!message || chatSending) return;

    setChatSending(true);

    try {
      const response = await fetch(
        `${API_URL}/projects/${project.id}/messages`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            user_id: currentUserId,
            user_name: currentUserName,
            message,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Message failed");
      }

      if (data.message) {
        setChatMessages((previousMessages) => [
          ...previousMessages,
          data.message,
        ]);
      }

      setChatText("");
    } catch (error) {
      console.error("Send message error:", error);
      setTerminalMessage("✕ Message could not be sent.");
    } finally {
      setChatSending(false);
    }
  };

  // ============================================================
  // CHAT KEYBOARD
  // ============================================================

  const handleChatKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  };

  // ============================================================
  // MESSAGE OWNER CHECK
  // ============================================================

  const isMyMessage = (message) => {
    if (!message) return false;

    if (
      currentUserId &&
      (message.user_id === currentUserId ||
        String(message.user_id) === String(currentUserId))
    ) {
      return true;
    }

    if (
      message.user_name &&
      message.user_name === currentUserName
    ) {
      return true;
    }

    return false;
  };

  return (
    <div className="workspace">

      {/* TOP BAR */}

      <header className="workspace-topbar">
        <div className="workspace-brand-area">
          <button
            className="back-btn"
            onClick={onBack}
            title="Back to project"
          >
            ←
          </button>

          <div className="workspace-logo">
            <span>◆</span> CollabSpace
          </div>

          <div className="workspace-divider"></div>

          <div className="workspace-project-name">
            {project?.name || "Project"}
          </div>
        </div>

        <div className="workspace-top-actions">
          <span className="workspace-status">
            <span className="status-dot"></span>
            Workspace Active
          </span>

          <span className="member-count">
            👥 {memberCount || 0}
          </span>

          <button
            className="run-project-btn"
            onClick={runProject}
            disabled={runningProject}
          >
            {runningProject ? "⏳ Building..." : "▶ Run Project"}
          </button>
        </div>
      </header>

      {/* MAIN WORKSPACE */}

      <div className="workspace-main">

        {/* EXPLORER */}

        <aside className="explorer-panel">

          <div className="panel-heading">
            <span>EXPLORER</span>

            <button
              className="panel-action-btn"
              onClick={() => setShowNewFileInput(true)}
              title="New File"
            >
              +
            </button>
          </div>

          <div className="project-folder-title">
            <span>▾</span>
            <span>📁</span>
            <span>
              {(project?.name || "PROJECT").toUpperCase()}
            </span>
          </div>

          {showNewFileInput && (
            <div className="new-file-box">
              <input
                autoFocus
                value={newFileName}
                onChange={(event) =>
                  setNewFileName(event.target.value)
                }
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    createNewFile();
                  }

                  if (event.key === "Escape") {
                    setShowNewFileInput(false);
                    setNewFileName("");
                  }
                }}
                placeholder="src/components/App.jsx"
              />

              <div className="new-file-actions">
                <button onClick={createNewFile}>
                  Create
                </button>

                <button
                  onClick={() => {
                    setShowNewFileInput(false);
                    setNewFileName("");
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          <div className="file-tree">
            {fileTree.length === 0 ? (
              <div className="empty-files">
                No files yet.
              </div>
            ) : (
              fileTree.map((node) => (
                <TreeNode
                  key={node.path}
                  node={node}
                  expandedFolders={expandedFolders}
                  toggleFolder={toggleFolder}
                  openFile={openFile}
                  activeFile={activeFile}
                />
              ))
            )}
          </div>
        </aside>

        {/* CENTER EDITOR */}

        <main className="editor-panel">

          {/* TABS */}

          <div className="editor-tabs">
            {openTabs.map((tab) => (
              <div
                key={tab}
                className={`editor-tab ${
                  activeFile === tab ? "active-tab" : ""
                }`}
                onClick={() => openFile(tab)}
              >
                <span>{getFileIcon(tab)}</span>

                <span className="tab-name">
                  {tab.split("/").pop()}
                </span>

                {activeFile === tab && !saved && (
                  <span className="unsaved-dot">●</span>
                )}

                <button
                  className="tab-close"
                  onClick={(event) => {
                    event.stopPropagation();
                    closeTab(tab);
                  }}
                  title="Close"
                >
                  ×
                </button>
              </div>
            ))}
          </div>

          {/* EDITOR TOOLBAR */}

          <div className="editor-toolbar">
            <div className="editor-file-path">
              {activeFile ? (
                <>
                  {activeFile.split("/").map((part, index) => (
                    <span key={index}>
                      {index > 0 && (
                        <span className="path-separator">
                          /
                        </span>
                      )}
                      {part}
                    </span>
                  ))}
                </>
              ) : (
                "No file selected"
              )}
            </div>

            <div className="editor-actions">
              {activeFile && (
                <button
                  className={`save-btn ${
                    saved ? "saved-state" : ""
                  }`}
                  onClick={saveFile}
                >
                  {saved ? "✓ Saved" : "● Save"}
                </button>
              )}

              {activeFile && (
                <button
                  className="delete-file-btn"
                  onClick={() => deleteFile(activeFile)}
                  title="Delete current file"
                >
                  🗑️
                </button>
              )}
            </div>
          </div>

          {/* MONACO EDITOR */}

          <div className="monaco-container">
            {activeFile ? (
              <Editor
                height="100%"
                width="100%"
                language={getFileLanguage(activeFile)}
                theme="vs-dark"
                value={code}
                onChange={handleCodeChange}
                onMount={handleEditorMount}
                options={{
                  automaticLayout: true,
                  minimap: {
                    enabled: true,
                  },
                  fontSize: 14,
                  lineNumbers: "on",
                  wordWrap: "on",
                  smoothScrolling: true,
                  cursorBlinking: "smooth",
                  scrollBeyondLastLine: false,
                  padding: {
                    top: 12,
                  },
                  tabSize: 2,
                }}
              />
            ) : (
              <div className="no-file-selected">
                <div className="no-file-icon">💻</div>
                <h3>Welcome to CollabSpace</h3>
                <p>
                  Select a file from Explorer to start coding.
                </p>
              </div>
            )}
          </div>

          {/* TERMINAL */}

          <div className="terminal-panel">
            <div className="terminal-header">
              <div className="terminal-tabs">
                <span className="terminal-tab active">
                  TERMINAL
                </span>

                <span className="terminal-tab">
                  OUTPUT
                </span>
              </div>
            </div>

            <div className="terminal-content">
              <span className="terminal-prompt">$</span>
              <span>{terminalMessage}</span>
            </div>
          </div>
        </main>

        {/* TEAM CHAT */}

        <aside className="chat-panel">

          <div className="chat-header">
            <div>
              <div className="chat-title">
                💬 Team Chat
              </div>

              <div className="chat-subtitle">
                {memberCount || 0} members in workspace
              </div>
            </div>
          </div>

          {/* MESSAGES */}

          <div className="chat-messages">
            {chatMessages.length === 0 ? (
              <div className="empty-chat">
                <div className="empty-chat-icon">
                  💬
                </div>

                <h4>No messages yet</h4>

                <p>
                  Start a conversation with your team.
                </p>
              </div>
            ) : (
              chatMessages.map((message, index) => {
                const mine = isMyMessage(message);

                return (
                  <div
                    key={
                      message.id ||
                      `${message.created_at}-${index}`
                    }
                    className={`chat-message ${
                      mine ? "my-message" : "other-message"
                    }`}
                  >
                    <div className="message-user">
                      {!mine && (
                        <div className="message-avatar">
                          {(message.user_name || "U")
                            .charAt(0)
                            .toUpperCase()}
                        </div>
                      )}

                      <span>
                        {mine
                          ? "You"
                          : message.user_name || "Team Member"}
                      </span>
                    </div>

                    <div className="message-bubble">
                      {message.message}
                    </div>

                    <div className="message-time">
                      {formatMessageTime(
                        message.created_at ||
                        message.timestamp ||
                        message.createdAt
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* CHAT INPUT */}

          <div className="chat-input-area">
            <textarea
              value={chatText}
              onChange={(event) =>
                setChatText(event.target.value)
              }
              onKeyDown={handleChatKeyDown}
              placeholder="Message your team..."
              rows={1}
              disabled={chatSending}
            />

            <button
              className="send-message-btn"
              onClick={sendMessage}
              disabled={
                chatSending || !chatText.trim()
              }
              title="Send message"
            >
              {chatSending ? "…" : "➤"}
            </button>
          </div>

          <div className="chat-hint">
            Press Enter to send · Shift + Enter for new line
          </div>
        </aside>
      </div>

      {/* FOOTER */}

      <footer className="workspace-footer">
        <div>
          <span className="footer-status-dot"></span>
          Connected
        </div>

        <div>
          {activeFile
            ? getFileLanguage(activeFile)
            : "Plain Text"}
        </div>

        <div>
          CollabSpace Workspace
        </div>
      </footer>

      {/* LIVE PREVIEW */}

      {showPreview && (
        <ProjectPreview
          files={files}
          projectName={project?.name}
          previewUrl={previewUrl}
          onClose={closePreview}
        />
      )}
    </div>
  );
}
