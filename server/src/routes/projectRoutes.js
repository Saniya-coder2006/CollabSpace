const express = require("express");
const db = require("../config/database");

const router = express.Router();

// ==================================================
// GET ALL PROJECTS
// ==================================================

router.get("/", (req, res) => {
  try {
    const projects = db
      .prepare(`
        SELECT *
        FROM projects
        ORDER BY created_at DESC
      `)
      .all();

    res.json({
      success: true,
      projects,
    });
  } catch (error) {
    console.error("Get projects error:", error);

    res.status(500).json({
      success: false,
      message: "Could not load projects.",
      error: error.message,
    });
  }
});

// ==================================================
// GET PROJECT MEMBERS COUNT
// ==================================================

router.get("/:id/members", (req, res) => {
  try {
    const projectId = Number(req.params.id);

    const project = db
      .prepare(`
        SELECT id
        FROM projects
        WHERE id = ?
      `)
      .get(projectId);

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found.",
      });
    }

    const result = db
      .prepare(`
        SELECT COUNT(*) AS count
        FROM project_members
        WHERE project_id = ?
      `)
      .get(projectId);

    res.json({
      success: true,
      members: result.count,
    });
  } catch (error) {
    console.error("Get members error:", error);

    res.status(500).json({
      success: false,
      message: "Could not load members.",
      error: error.message,
    });
  }
});

// ==================================================
// JOIN PROJECT
// ==================================================

router.post("/:id/join", (req, res) => {
  try {
    const projectId = Number(req.params.id);
    const { user_id } = req.body;

    if (!projectId || !user_id) {
      return res.status(400).json({
        success: false,
        message: "Project ID and User ID are required.",
      });
    }

    const project = db
      .prepare(`
        SELECT *
        FROM projects
        WHERE id = ?
      `)
      .get(projectId);

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found.",
      });
    }

    const user = db
      .prepare(`
        SELECT id, name
        FROM users
        WHERE id = ?
      `)
      .get(user_id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const existingMember = db
      .prepare(`
        SELECT id
        FROM project_members
        WHERE project_id = ?
        AND user_id = ?
      `)
      .get(projectId, user_id);

    if (existingMember) {
      const currentCount = db
        .prepare(`
          SELECT COUNT(*) AS count
          FROM project_members
          WHERE project_id = ?
        `)
        .get(projectId).count;

      return res.json({
        success: true,
        alreadyJoined: true,
        message: "You have already joined this project.",
        members: currentCount,
      });
    }

    const memberCount = db
      .prepare(`
        SELECT COUNT(*) AS count
        FROM project_members
        WHERE project_id = ?
      `)
      .get(projectId).count;

    if (memberCount >= project.team_size) {
      return res.status(400).json({
        success: false,
        message: "This project team is already full.",
      });
    }

    db.prepare(`
      INSERT INTO project_members
      (project_id, user_id)
      VALUES (?, ?)
    `).run(projectId, user_id);

    const newMemberCount = db
      .prepare(`
        SELECT COUNT(*) AS count
        FROM project_members
        WHERE project_id = ?
      `)
      .get(projectId).count;

    res.json({
      success: true,
      alreadyJoined: false,
      message: "You joined the project successfully!",
      members: newMemberCount,
    });
  } catch (error) {
    console.error("Join project error:", error);

    res.status(500).json({
      success: false,
      message: "Could not join project.",
      error: error.message,
    });
  }
});

// ==================================================
// GET PROJECT MESSAGES
// ==================================================

router.get("/:id/messages", (req, res) => {
  try {
    const projectId = Number(req.params.id);

    const project = db
      .prepare(`
        SELECT id
        FROM projects
        WHERE id = ?
      `)
      .get(projectId);

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found.",
      });
    }

    const messages = db
      .prepare(`
        SELECT
          messages.id,
          messages.project_id,
          messages.user_id,
          users.name AS user_name,
          messages.message,
          messages.created_at
        FROM messages
        INNER JOIN users
          ON messages.user_id = users.id
        WHERE messages.project_id = ?
        ORDER BY messages.created_at ASC, messages.id ASC
      `)
      .all(projectId);

    res.json({
      success: true,
      messages,
    });
  } catch (error) {
    console.error("Get messages error:", error);

    res.status(500).json({
      success: false,
      message: "Could not load messages.",
      error: error.message,
    });
  }
});

// ==================================================
// SEND PROJECT MESSAGE
// ==================================================

router.post("/:id/messages", (req, res) => {
  try {
    const projectId = Number(req.params.id);
    const { user_id, message } = req.body;

    if (!projectId || !user_id || !message || !message.trim()) {
      return res.status(400).json({
        success: false,
        message: "User ID and message are required.",
      });
    }

    const project = db
      .prepare(`
        SELECT id
        FROM projects
        WHERE id = ?
      `)
      .get(projectId);

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found.",
      });
    }

    const user = db
      .prepare(`
        SELECT id, name
        FROM users
        WHERE id = ?
      `)
      .get(user_id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const member = db
      .prepare(`
        SELECT id
        FROM project_members
        WHERE project_id = ?
        AND user_id = ?
      `)
      .get(projectId, user_id);

    if (!member) {
      return res.status(403).json({
        success: false,
        message: "Only project members can send messages.",
      });
    }

    const result = db
      .prepare(`
        INSERT INTO messages
        (project_id, user_id, message)
        VALUES (?, ?, ?)
      `)
      .run(projectId, user_id, message.trim());

    const newMessage = db
      .prepare(`
        SELECT
          messages.id,
          messages.project_id,
          messages.user_id,
          users.name AS user_name,
          messages.message,
          messages.created_at
        FROM messages
        INNER JOIN users
          ON messages.user_id = users.id
        WHERE messages.id = ?
      `)
      .get(result.lastInsertRowid);

    res.status(201).json({
      success: true,

      // ProjectWorkspace.jsx expects data.message
      message: newMessage,
    });
  } catch (error) {
    console.error("Send message error:", error);

    res.status(500).json({
      success: false,
      message: "Could not send message.",
      error: error.message,
    });
  }
});

// ==================================================
// PROJECT FILES
// ==================================================

// ==================================================
// GET ALL PROJECT FILES
// ==================================================

router.get("/:id/files", (req, res) => {
  try {
    const projectId = Number(req.params.id);

    if (!projectId) {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID.",
      });
    }

    const project = db
      .prepare(`
        SELECT id
        FROM projects
        WHERE id = ?
      `)
      .get(projectId);

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found.",
      });
    }

    const files = db
      .prepare(`
        SELECT
          id,
          file_name,
          content,
          updated_at
        FROM project_files
        WHERE project_id = ?
        ORDER BY file_name ASC
      `)
      .all(projectId);

    res.json({
      success: true,
      files,
    });
  } catch (error) {
    console.error("Get project files error:", error);

    res.status(500).json({
      success: false,
      message: "Could not load project files.",
      error: error.message,
    });
  }
});

// ==================================================
// SAVE / CREATE PROJECT FILE
// ==================================================

router.post("/:id/files", (req, res) => {
  try {
    const projectId = Number(req.params.id);
    const { file_name, content = "" } = req.body;

    if (!projectId || !file_name || !file_name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Project ID and file name are required.",
      });
    }

    const cleanFileName = file_name.trim();

    const project = db
      .prepare(`
        SELECT id
        FROM projects
        WHERE id = ?
      `)
      .get(projectId);

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found.",
      });
    }

    const existingFile = db
      .prepare(`
        SELECT id
        FROM project_files
        WHERE project_id = ?
        AND file_name = ?
      `)
      .get(projectId, cleanFileName);

    if (existingFile) {
      db.prepare(`
        UPDATE project_files
        SET
          content = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE project_id = ?
        AND file_name = ?
      `).run(
        String(content),
        projectId,
        cleanFileName
      );
    } else {
      db.prepare(`
        INSERT INTO project_files
        (
          project_id,
          file_name,
          content
        )
        VALUES (?, ?, ?)
      `).run(
        projectId,
        cleanFileName,
        String(content)
      );
    }

    const savedFile = db
      .prepare(`
        SELECT
          id,
          file_name,
          content,
          updated_at
        FROM project_files
        WHERE project_id = ?
        AND file_name = ?
      `)
      .get(projectId, cleanFileName);

    res.json({
      success: true,
      message: "File saved successfully.",
      file: savedFile,
    });
  } catch (error) {
    console.error("Save project file error:", error);

    res.status(500).json({
      success: false,
      message: "Could not save project file.",
      error: error.message,
    });
  }
});

// ==================================================
// DELETE PROJECT FILE
// ==================================================

router.delete("/:id/files/:fileName", (req, res) => {
  try {
    const projectId = Number(req.params.id);
    const fileName = decodeURIComponent(req.params.fileName);

    if (!projectId || !fileName) {
      return res.status(400).json({
        success: false,
        message: "Project ID and file name are required.",
      });
    }

    const result = db
      .prepare(`
        DELETE FROM project_files
        WHERE project_id = ?
        AND file_name = ?
      `)
      .run(projectId, fileName);

    if (result.changes === 0) {
      return res.status(404).json({
        success: false,
        message: "File not found.",
      });
    }

    res.json({
      success: true,
      message: "File deleted successfully.",
    });
  } catch (error) {
    console.error("Delete project file error:", error);

    res.status(500).json({
      success: false,
      message: "Could not delete project file.",
      error: error.message,
    });
  }
});

// ==================================================
// GET ONE PROJECT
// ==================================================

router.get("/:id", (req, res) => {
  try {
    const projectId = Number(req.params.id);

    const project = db
      .prepare(`
        SELECT *
        FROM projects
        WHERE id = ?
      `)
      .get(projectId);

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found.",
      });
    }

    res.json({
      success: true,
      project,
    });
  } catch (error) {
    console.error("Get project error:", error);

    res.status(500).json({
      success: false,
      message: "Could not load project.",
      error: error.message,
    });
  }
});

// ==================================================
// CREATE PROJECT
// ==================================================

router.post("/", (req, res) => {
  try {
    const {
      name,
      description,
      category,
      skills,
      team_size,
      image,
      featured,
      user_id,
    } = req.body;

    if (!name || !description || !category || !skills) {
      return res.status(400).json({
        success: false,
        message: "Please fill all required fields.",
      });
    }

    if (!user_id) {
      return res.status(400).json({
        success: false,
        message: "User ID is required to create a project.",
      });
    }

    const user = db
      .prepare(`
        SELECT id
        FROM users
        WHERE id = ?
      `)
      .get(user_id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const requestedTeamSize = Number(team_size) || 1;

    if (requestedTeamSize < 1) {
      return res.status(400).json({
        success: false,
        message: "Team size must be at least 1.",
      });
    }

    // Use a transaction so project + creator membership
    // are created together.
    const createProject = db.transaction(() => {
      const result = db
        .prepare(`
          INSERT INTO projects
          (
            name,
            description,
            category,
            skills,
            team_size,
            image,
            featured
          )
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          name.trim(),
          description.trim(),
          category,
          skills.trim(),
          requestedTeamSize,
          image || "",
          featured ? 1 : 0
        );

      const projectId = result.lastInsertRowid;

      // Automatically add creator as first team member.
      db.prepare(`
        INSERT INTO project_members
        (project_id, user_id)
        VALUES (?, ?)
      `).run(projectId, user_id);

      return projectId;
    });

    const projectId = createProject();

    const project = db
      .prepare(`
        SELECT *
        FROM projects
        WHERE id = ?
      `)
      .get(projectId);

    res.status(201).json({
      success: true,
      message: "Project created successfully.",
      project,
      members: 1,
    });
  } catch (error) {
    console.error("Create project error:", error);

    res.status(500).json({
      success: false,
      message: "Could not create project.",
      error: error.message,
    });
  }
});

// ==================================================
// DELETE PROJECT
// ==================================================

router.delete("/:id", (req, res) => {
  try {
    const projectId = Number(req.params.id);

    const result = db
      .prepare(`
        DELETE FROM projects
        WHERE id = ?
      `)
      .run(projectId);

    if (result.changes === 0) {
      return res.status(404).json({
        success: false,
        message: "Project not found.",
      });
    }

    res.json({
      success: true,
      message: "Project deleted successfully.",
    });
  } catch (error) {
    console.error("Delete project error:", error);

    res.status(500).json({
      success: false,
      message: "Could not delete project.",
      error: error.message,
    });
  }
});

// ==================================================
// EXPORT ROUTER
// ==================================================

module.exports = router;