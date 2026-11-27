
const express = require("express");
const fs = require("fs");
const path = require("path");
const db = require("../config/database");

const router = express.Router();

// Client folder
const clientFolder = path.resolve(__dirname, "../../../client");

// Temporary preview folder
const previewFolder = path.join(
  clientFolder,
  ".collabspace-previews"
);

// --------------------------------------------------
// RUN / BUILD PROJECT
// POST /api/preview/:id/run
// --------------------------------------------------

router.post("/:id/run", async (req, res) => {
  try {
    const projectId = Number(req.params.id);

    if (!Number.isSafeInteger(projectId) || projectId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID.",
      });
    }

    // Find project
    const project = db
      .prepare("SELECT id, name FROM projects WHERE id = ?")
      .get(projectId);

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found.",
      });
    }

    // Get all saved project files
    const files = db
      .prepare(`
        SELECT file_name, content
        FROM project_files
        WHERE project_id = ?
      `)
      .all(projectId);

    if (!files.length) {
      return res.status(400).json({
        success: false,
        message: "This project has no files to run.",
      });
    }

    const projectFolder = path.join(
      previewFolder,
      String(projectId)
    );

    const distFolder = path.join(projectFolder, "dist");

    // Remove previous preview build
    await fs.promises.rm(projectFolder, {
      recursive: true,
      force: true,
    });

    await fs.promises.mkdir(projectFolder, {
      recursive: true,
    });

    // --------------------------------------------------
    // COPY PROJECT FILES
    // --------------------------------------------------

    for (const file of files) {
      const fileName = String(file.file_name || "").replace(/\\/g, "/");

      if (
        !fileName ||
        fileName.startsWith("/") ||
        /^[a-zA-Z]:/.test(fileName) ||
        fileName.includes("\0") ||
        fileName.split("/").some(
          (part) =>
            part === ".." ||
            part === "" ||
            part === "."
        )
      ) {
        throw new Error(
          "Invalid project file path: " + fileName
        );
      }

      const destination = path.resolve(
        projectFolder,
        fileName
      );

      const relativePath = path.relative(
        projectFolder,
        destination
      );

      if (
        relativePath.startsWith("..") ||
        path.isAbsolute(relativePath)
      ) {
        throw new Error("Project file path is not allowed.");
      }

      await fs.promises.mkdir(
        path.dirname(destination),
        { recursive: true }
      );

      await fs.promises.writeFile(
        destination,
        String(file.content ?? ""),
        "utf8"
      );
    }

    // --------------------------------------------------
    // PROJECT FILE LOCATIONS
    // --------------------------------------------------

    const appFile = path.join(
      projectFolder,
      "src",
      "App.jsx"
    );

    const mainFile = path.join(
      projectFolder,
      "src",
      "main.jsx"
    );

    const srcCssFile = path.join(
      projectFolder,
      "src",
      "styles.css"
    );

    const rootCssFile = path.join(
      projectFolder,
      "styles.css"
    );

    const indexFile = path.join(
      projectFolder,
      "index.html"
    );

    // --------------------------------------------------
    // CSS IMPORT COMPATIBILITY FIX
    // --------------------------------------------------

    // App.jsx may contain:
    // import "../styles.css";
    //
    // This import expects styles.css in the project root.
    //
    // If the project has src/styles.css instead,
    // create a root-level copy for compatibility.

    if (
      !fs.existsSync(rootCssFile) &&
      fs.existsSync(srcCssFile)
    ) {
      await fs.promises.copyFile(
        srcCssFile,
        rootCssFile
      );

      console.log(
        `CSS compatibility file created for project ${projectId}`
      );
    }

    // --------------------------------------------------
    // AUTOMATIC REACT SETUP
    // --------------------------------------------------

    if (fs.existsSync(appFile)) {
      // Create main.jsx if missing
      if (!fs.existsSync(mainFile)) {
        const mainContent = `
import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
`;

        await fs.promises.writeFile(
          mainFile,
          mainContent,
          "utf8"
        );
      }

      // Automatically import src/styles.css if it exists
      if (fs.existsSync(srcCssFile)) {
        let mainContent = await fs.promises.readFile(
          mainFile,
          "utf8"
        );

        if (!mainContent.includes("./styles.css")) {
          mainContent =
            'import "./styles.css";\n' + mainContent;

          await fs.promises.writeFile(
            mainFile,
            mainContent,
            "utf8"
          );
        }
      }

      // Create index.html if missing
      if (!fs.existsSync(indexFile)) {
        const safeTitle = String(project.name || "CollabSpace")
          .replace(/[&<>"']/g, "");

        const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${safeTitle}</title>
</head>
<body>
  <div id="root"></div>
  <script type="module" src="/src/main.jsx"></script>
</body>
</html>`;

        await fs.promises.writeFile(
          indexFile,
          html,
          "utf8"
        );
      } else {
        // Ensure main.jsx is loaded
        let html = await fs.promises.readFile(
          indexFile,
          "utf8"
        );

        if (!html.includes("src/main.jsx")) {
          if (html.includes("</body>")) {
            html = html.replace(
              "</body>",
              '  <script type="module" src="/src/main.jsx"></script>\n</body>'
            );
          } else {
            html +=
              '\n<script type="module" src="/src/main.jsx"></script>\n';
          }

          await fs.promises.writeFile(
            indexFile,
            html,
            "utf8"
          );
        }
      }
    }

    if (!fs.existsSync(indexFile)) {
      throw new Error(
        "index.html was not found. Please create an index.html file."
      );
    }

    // --------------------------------------------------
    // VITE BUILD
    // --------------------------------------------------

    const { build } = await import("vite");

    await build({
      root: projectFolder,

      configFile: false,

      base: `/api/preview/${projectId}/`,

      esbuild: {
        jsx: "automatic",
      },

      build: {
        outDir: distFolder,
        emptyOutDir: true,
      },

      logLevel: "warn",
    });

    // Successful build
    return res.json({
      success: true,
      message: "Project built successfully.",
      previewUrl: `/api/preview/${projectId}/`,
    });

  } catch (error) {
    console.error(
      "Project preview error:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Could not run project: " + error.message,
    });
  }
});

// --------------------------------------------------
// SERVE BUILT PROJECT
// GET /api/preview/:id/
// --------------------------------------------------

router.use("/:id", (req, res, next) => {
  const projectId = Number(req.params.id);

  if (!Number.isSafeInteger(projectId) || projectId <= 0) {
    return res.status(404).send("Preview not found.");
  }

  const distFolder = path.join(
    previewFolder,
    String(projectId),
    "dist"
  );

  const indexFile = path.join(
    distFolder,
    "index.html"
  );

  const serveStatic = express.static(distFolder);

  serveStatic(req, res, (error) => {
    if (error) {
      return next(error);
    }

    // Support React Router and other client-side routes
    if (
      req.method === "GET" &&
      !path.extname(req.path) &&
      fs.existsSync(indexFile)
    ) {
      return res.sendFile(indexFile);
    }

    return next();
  });
});

module.exports = router;
