import { useEffect, useState } from "react";
import "./App.css";
import ProjectWorkspace from "./ProjectWorkspace";

const API_URL = "http://localhost:5000/api";

function App() {
  const [page, setPage] = useState("login");

  const [projects, setProjects] = useState([]);
  const [selectedProject, setSelectedProject] = useState(null);

  const [loadingProject, setLoadingProject] = useState(false);
  const [memberCount, setMemberCount] = useState(0);

  const [loginData, setLoginData] = useState({
    email: "",
    password: "",
  });

  const [signupData, setSignupData] = useState({
    name: "",
    email: "",
    password: "",
  });

  const [message, setMessage] = useState("");

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");

  const [newProject, setNewProject] = useState({
    name: "",
    description: "",
    category: "Web Development",
    skills: "",
    team_size: 1,
    image: "",
    featured: false,
  });

  // =========================
  // LOAD PROJECTS
  // =========================

  const fetchProjects = async () => {
    try {
      const response = await fetch(`${API_URL}/projects`);
      const data = await response.json();

      if (data.success) {
        setProjects(data.projects);
      }
    } catch (error) {
      console.error("Project loading error:", error);
    }
  };

  useEffect(() => {
    if (page === "dashboard") {
      fetchProjects();
    }
  }, [page]);

  // =========================
  // OPEN PROJECT DETAILS
  // =========================

  const openProject = async (project) => {
    setSelectedProject(project);
    setPage("details");
    setLoadingProject(true);
    setMessage("");
    setMemberCount(project.team_size || 1);

    try {
      // Get latest project information
      const response = await fetch(
        `${API_URL}/projects/${project.id}`
      );

      const data = await response.json();

      if (data.success && data.project) {
        setSelectedProject(data.project);
      }

      // Get current members
      try {
        const memberResponse = await fetch(
          `${API_URL}/projects/${project.id}/members`
        );

        const memberData = await memberResponse.json();

        if (memberData.success) {
          setMemberCount(
            memberData.members ?? memberData.count ?? 0
          );
        }
      } catch (memberError) {
        console.log(
          "Could not load member count:",
          memberError
        );
      }
    } catch (error) {
      console.error(
        "Could not load detailed project:",
        error
      );
    } finally {
      setLoadingProject(false);
    }
  };

  // =========================
  // JOIN PROJECT
  // =========================

  const handleJoinProject = async () => {
    const user =
      JSON.parse(
        localStorage.getItem("collabspaceUser")
      ) || {};

    if (!user.id) {
      setMessage("Please login again.");
      return;
    }

    if (!selectedProject) {
      setMessage("Project not found.");
      return;
    }

    try {
      const response = await fetch(
        `${API_URL}/projects/${selectedProject.id}/join`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            user_id: user.id,
          }),
        }
      );

      const data = await response.json();

      if (data.success) {
        setMessage(
          `🎉 ${data.message || "You joined the project!"}`
        );

        // Update member count immediately
        if (data.members !== undefined) {
          setMemberCount(data.members);
        }

        // Refresh project cards
        await fetchProjects();
      } else {
        setMessage(
          data.message || "Could not join the project."
        );
      }
    } catch (error) {
      console.error("Join project error:", error);
      setMessage("Cannot connect to server.");
    }
  };

  // =========================
  // LOGIN
  // =========================

  const handleLogin = async (e) => {
    e.preventDefault();

    if (!loginData.email || !loginData.password) {
      setMessage("Please enter email and password.");
      return;
    }

    try {
      const response = await fetch(`${API_URL}/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(loginData),
      });

      const data = await response.json();

      if (data.success) {
        localStorage.setItem(
          "collabspaceUser",
          JSON.stringify(data.user)
        );

        setMessage("");
        setPage("dashboard");
      } else {
        setMessage(
          data.message || "Invalid email or password."
        );
      }
    } catch (error) {
      console.error(error);
      setMessage("Cannot connect to server.");
    }
  };

  // =========================
  // SIGN UP
  // =========================

  const handleSignup = async (e) => {
    e.preventDefault();

    if (
      !signupData.name ||
      !signupData.email ||
      !signupData.password
    ) {
      setMessage("Please fill all fields.");
      return;
    }

    if (signupData.password.length < 6) {
      setMessage(
        "Password must be at least 6 characters."
      );
      return;
    }

    try {
      const response = await fetch(`${API_URL}/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(signupData),
      });

      const data = await response.json();

      if (data.success) {
        setMessage(
          "Account created successfully! 🎉"
        );

        setLoginData({
          email: signupData.email,
          password: "",
        });

        setSignupData({
          name: "",
          email: "",
          password: "",
        });

        setTimeout(() => {
          setMessage("");
          setPage("login");
        }, 1200);
      } else {
        setMessage(
          data.message || "Could not create account."
        );
      }
    } catch (error) {
      console.error(error);
      setMessage("Cannot connect to server.");
    }
  };

  // =========================
  // LOGOUT
  // =========================

  const logout = () => {
    localStorage.removeItem("collabspaceUser");

    setPage("login");
    setSelectedProject(null);
    setMessage("");
  };

  // =========================
  // CREATE PROJECT
  // =========================

  const handleCreateProject = async (e) => {
    e.preventDefault();

    if (
      !newProject.name ||
      !newProject.description ||
      !newProject.category ||
      !newProject.skills
    ) {
      setMessage(
        "Please fill all required fields."
      );
      return;
    }

    try {
      const response = await fetch(
        `${API_URL}/projects`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(newProject),
        }
      );

      const data = await response.json();

      if (data.success) {
        setMessage(
          "Project created successfully! 🚀"
        );

        setNewProject({
          name: "",
          description: "",
          category: "Web Development",
          skills: "",
          team_size: 1,
          image: "",
          featured: false,
        });

        await fetchProjects();

        setTimeout(() => {
          setMessage("");
          setPage("dashboard");
        }, 1000);
      } else {
        setMessage(
          data.message ||
            "Could not create project."
        );
      }
    } catch (error) {
      console.error(error);
      setMessage("Cannot connect to server.");
    }
  };

  // =========================
  // LOGIN PAGE
  // =========================

  if (page === "login") {
    return (
      <div className="login-container">
        <div className="login-left">
          <div className="brand-mark"></div>

          <h1>CollabSpace</h1>

          <p>
            Collaborate, manage projects and get
            work done together.
          </p>

          <div className="login-decoration">
           
          </div>
        </div>

        <div className="login-card">
          <h2>Welcome Back</h2>

          <p className="subtitle">
            Sign in to continue to your workspace
          </p>

          <form onSubmit={handleLogin}>
            <label>Email</label>

            <input
              type="email"
              placeholder="Enter your email"
              value={loginData.email}
              onChange={(e) =>
                setLoginData({
                  ...loginData,
                  email: e.target.value,
                })
              }
            />

            <label>Password</label>

            <input
              type="password"
              placeholder="Enter your password"
              value={loginData.password}
              onChange={(e) =>
                setLoginData({
                  ...loginData,
                  password: e.target.value,
                })
              }
            />

            <button type="submit">
              Sign In →
            </button>
          </form>

          {message && (
            <p className="form-message">
              {message}
            </p>
          )}

          <p className="signup-text">
            Don't have an account?{" "}
            <button
              className="link-button"
              onClick={() => {
                setMessage("");
                setPage("signup");
              }}
            >
              Sign Up
            </button>
          </p>
        </div>
      </div>
    );
  }

  // =========================
  // SIGN UP PAGE
  // =========================

  if (page === "signup") {
    return (
      <div className="login-container">
        <div className="login-left">
          <div className="brand-mark">
            
          </div>

          <h1>Join CollabSpace</h1>

          <p>
            Create your account and start
            collaborating on amazing projects.
          </p>

          <div className="login-decoration">
           
          </div>
        </div>

        <div className="login-card">
          <h2>Create Account</h2>

          <p className="subtitle">
            Join your workspace today
          </p>

          <form onSubmit={handleSignup}>
            <label>Full Name</label>

            <input
              type="text"
              placeholder="Enter your name"
              value={signupData.name}
              onChange={(e) =>
                setSignupData({
                  ...signupData,
                  name: e.target.value,
                })
              }
            />

            <label>Email</label>

            <input
              type="email"
              placeholder="Enter your email"
              value={signupData.email}
              onChange={(e) =>
                setSignupData({
                  ...signupData,
                  email: e.target.value,
                })
              }
            />

            <label>Password</label>

            <input
              type="password"
              placeholder="Create a password"
              value={signupData.password}
              onChange={(e) =>
                setSignupData({
                  ...signupData,
                  password: e.target.value,
                })
              }
            />

            <button type="submit">
              Create Account →
            </button>
          </form>

          {message && (
            <p className="form-message">
              {message}
            </p>
          )}

          <p className="signup-text">
            Already have an account?{" "}
            <button
              className="link-button"
              onClick={() => {
                setMessage("");
                setPage("login");
              }}
            >
              Sign In
            </button>
          </p>
        </div>
      </div>
    );
  }

  // =========================
  // CREATE PROJECT PAGE
  // =========================

  if (page === "create") {
    return (
      <div className="dashboard">
        <nav className="dashboard-nav">
          <div className="logo">
            <span className="logo-icon">
              C
            </span>

            Collab<span>Space</span>
          </div>

          <div className="nav-actions">
            <button
              onClick={() =>
                setPage("dashboard")
              }
            >
              Projects
            </button>

            <button onClick={logout}>
              Logout
            </button>
          </div>
        </nav>

        <main className="create-page">
          <button
            className="back-button"
            onClick={() =>
              setPage("dashboard")
            }
          >
            ← Back to Projects
          </button>

          <div className="create-header">
            <p className="small-title">
              BUILD SOMETHING GREAT
            </p>

            <h1>Create a Project</h1>

            <p>
              Share your idea and find talented
              people to build it with.
            </p>
          </div>

          <form
            className="create-form"
            onSubmit={handleCreateProject}
          >
            <div className="form-group">
              <label>
                Project Name *
              </label>

              <input
                type="text"
                placeholder="e.g. TravelWise"
                value={newProject.name}
                onChange={(e) =>
                  setNewProject({
                    ...newProject,
                    name: e.target.value,
                  })
                }
              />
            </div>

            <div className="form-group">
              <label>
                Description *
              </label>

              <textarea
                placeholder="Describe your project..."
                value={newProject.description}
                onChange={(e) =>
                  setNewProject({
                    ...newProject,
                    description:
                      e.target.value,
                  })
                }
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>
                  Category *
                </label>

                <select
                  value={newProject.category}
                  onChange={(e) =>
                    setNewProject({
                      ...newProject,
                      category:
                        e.target.value,
                    })
                  }
                >
                  <option>
                    Web Development
                  </option>

                  <option>
                    Education
                  </option>

                  <option>
                    Environment
                  </option>

                  <option>
                    AI
                  </option>

                  <option>
                    Mobile App
                  </option>

                  <option>
                    Other
                  </option>
                </select>
              </div>

              <div className="form-group">
                <label>
                  Team Size
                </label>

                <input
                  type="number"
                  min="1"
                  max="20"
                  value={
                    newProject.team_size
                  }
                  onChange={(e) =>
                    setNewProject({
                      ...newProject,
                      team_size:
                        Number(
                          e.target.value
                        ),
                    })
                  }
                />
              </div>
            </div>

            <div className="form-group">
              <label>
                Skills *
              </label>

              <input
                type="text"
                placeholder="React, Node.js, UI/UX"
                value={newProject.skills}
                onChange={(e) =>
                  setNewProject({
                    ...newProject,
                    skills:
                      e.target.value,
                  })
                }
              />

              <small>
                Separate skills with commas.
              </small>
            </div>

            <div className="form-group">
              <label>
                Project Image URL
              </label>

              <input
                type="text"
                placeholder="https://..."
                value={newProject.image}
                onChange={(e) =>
                  setNewProject({
                    ...newProject,
                    image:
                      e.target.value,
                  })
                }
              />
            </div>

            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={
                  newProject.featured
                }
                onChange={(e) =>
                  setNewProject({
                    ...newProject,
                    featured:
                      e.target.checked,
                  })
                }
              />

              Mark as featured project
            </label>

            {message && (
              <p className="form-message">
                {message}
              </p>
            )}

            <button
              className="create-submit"
              type="submit"
            >
              Create Project 🚀
            </button>
          </form>
        </main>
      </div>
    );
  }

  // =========================
  // PROJECT WORKSPACE
  // =========================

  if (page === "workspace") {
    if (!selectedProject) {
      setPage("dashboard");
      return null;
    }

    return (
      <ProjectWorkspace
        project={selectedProject}
        memberCount={memberCount}
        onBack={() =>
          setPage("details")
        }
      />
    );
  }

  // =========================
  // PROJECT DETAILS PAGE
  // =========================

  if (page === "details") {
    if (!selectedProject) {
      return (
        <div className="dashboard">
          <nav className="dashboard-nav">
            <div className="logo">
              <span className="logo-icon">
              </span>

              Collab<span>Space</span>
            </div>
          </nav>

          <main className="dashboard-content">
            <h2>
              Project not found
            </h2>

            <button
              className="primary-btn"
              onClick={() =>
                setPage("dashboard")
              }
            >
              ← Back to Projects
            </button>
          </main>
        </div>
      );
    }

    const skills =
      typeof selectedProject.skills === "string"
        ? selectedProject.skills
            .split(",")
            .map((skill) =>
              skill.trim()
            )
            .filter(Boolean)
        : [];

    const currentUser =
      JSON.parse(
        localStorage.getItem(
          "collabspaceUser"
        )
      ) || {};

    return (
      <div className="dashboard">
        <nav className="dashboard-nav">
          <div className="logo">
            <span className="logo-icon">
            </span>

            Collab<span>Space</span>
          </div>

          <div className="nav-actions">
            <button
              onClick={() =>
                setPage("dashboard")
              }
            >
              Projects
            </button>

            <button onClick={logout}>
              Logout
            </button>
          </div>
        </nav>

        <main className="dashboard-content">
          <button
            className="back-button"
            onClick={() =>
              setPage("dashboard")
            }
          >
            ← Back to Projects
          </button>

          <section className="project-details">
            <div className="project-details-header">
              <div className="details-icon">
                {selectedProject.image ? (
                  <img
                    src={
                      selectedProject.image
                    }
                    alt={
                      selectedProject.name
                    }
                  />
                ) : (
                  "🚀"
                )}
              </div>

              <div className="details-title">
                <span className="project-category">
                  {selectedProject.category}
                </span>

                <h1>
                  {selectedProject.name}
                </h1>

                {(selectedProject.featured ===
                  1 ||
                  selectedProject.featured ===
                    true) && (
                  <span className="featured-badge">
                    ⭐ Featured
                  </span>
                )}
              </div>
            </div>

            <div className="details-card">
              <p className="small-title">
                ABOUT THIS PROJECT
              </p>

              <h2>
                Project Description
              </h2>

              <p className="details-description">
                {
                  selectedProject.description
                }
              </p>
            </div>

            <div className="details-grid">
              <div className="details-card">
                <p className="small-title">
                  REQUIRED SKILLS
                </p>

                <h2>
                  Skills
                </h2>

                <div className="skills details-skills">
                  {skills.length > 0 ? (
                    skills.map(
                      (skill, index) => (
                        <span
                          key={`${skill}-${index}`}
                        >
                          {skill}
                        </span>
                      )
                    )
                  ) : (
                    <span>
                      No skills listed
                    </span>
                  )}
                </div>
              </div>

              <div className="details-card">
                <p className="small-title">
                  TEAM
                </p>

                <h2>
                  Team Information
                </h2>

                <p className="team-info">
                  👥{" "}
                  <strong>
                    {memberCount || 1}
                  </strong>{" "}
                  members
                </p>
              </div>
            </div>

            {loadingProject && (
              <p className="form-message">
                Loading latest project details...
              </p>
            )}

            <div className="details-actions">
              <button
                className="primary-btn"
                onClick={
                  handleJoinProject
                }
              >
                🤝 Join Project
              </button>

              <button
                className="primary-btn"
                onClick={() =>
                  setPage("workspace")
                }
              >
                💻 Open Workspace
              </button>

              <button
                className="secondary-btn"
                onClick={() =>
                  setPage("dashboard")
                }
              >
                ← Back
              </button>
            </div>

            {message && (
              <p className="form-message">
                {message}
              </p>
            )}
          </section>
        </main>
      </div>
    );
  }

  // =========================
  // DASHBOARD
  // =========================

  const categories = [
    "All",
    "Web Development",
    "Education",
    "Environment",
    "AI",
    "Mobile App",
    "Other",
  ];

  const filteredProjects =
    projects.filter((project) => {
      const text =
        search.toLowerCase();

      const projectName =
        String(
          project.name || ""
        ).toLowerCase();

      const projectDescription =
        String(
          project.description || ""
        ).toLowerCase();

      const projectSkills =
        String(
          project.skills || ""
        ).toLowerCase();

      const matchesSearch =
        projectName.includes(text) ||
        projectDescription.includes(
          text
        ) ||
        projectSkills.includes(text);

      const matchesCategory =
        category === "All" ||
        project.category === category;

      return (
        matchesSearch &&
        matchesCategory
      );
    });

  const user =
    JSON.parse(
      localStorage.getItem(
        "collabspaceUser"
      )
    ) || {};

  return (
    <div className="dashboard">
      <nav className="dashboard-nav">
        <div className="logo">
          <span className="logo-icon">
            C
          </span>

          Collab<span>Space</span>
        </div>

        <div className="nav-actions">
          <button className="nav-active">
            Projects
          </button>

          <button
            onClick={() => {
              setMessage("");
              setPage("create");
            }}
          >
            + Create Project
          </button>

          <button onClick={logout}>
            Logout
          </button>
        </div>
      </nav>

      <main className="dashboard-content">
        <section className="welcome-section">
          <div>
            <p className="small-title">
              YOUR WORKSPACE
            </p>

            <h1>
              Welcome,
              <span>
                {" "}
                {user.name ||
                  "Collaborator"}.
              </span>
            </h1>

            <p>
              Discover projects, connect with
              students and turn ideas into reality.
            </p>
          </div>

          <button
            className="big-create-button"
            onClick={() =>
              setPage("create")
            }
          >
            + Start a Project
          </button>
        </section>

        <section className="stats">
          <div className="stat-card">
            <span>📁</span>

            <div>
              <strong>
                {projects.length}
              </strong>

              <small>
                Total Projects
              </small>
            </div>
          </div>

          <div className="stat-card">
            <span>🤝</span>

            <div>
              <strong>
                0
              </strong>

              <small>
                Collaborations
              </small>
            </div>
          </div>

          <div className="stat-card">
            <span>⭐</span>

            <div>
              <strong>
                {
                  projects.filter(
                    (p) =>
                      p.featured === 1 ||
                      p.featured === true
                  ).length
                }
              </strong>

              <small>
                Featured
              </small>
            </div>
          </div>
        </section>

        <section className="projects-section">
          <div className="section-heading">
            <div>
              <p className="small-title">
                DISCOVER
              </p>

              <h2>
                Explore Projects
              </h2>
            </div>

            <span>
              {filteredProjects.length} projects
            </span>
          </div>

          <div className="search-box">
            🔍

            <input
              type="text"
              placeholder="Search projects or skills..."
              value={search}
              onChange={(e) =>
                setSearch(
                  e.target.value
                )
              }
            />
          </div>

          <div className="categories">
            {categories.map(
              (item) => (
                <button
                  key={item}
                  className={
                    category === item
                      ? "category active"
                      : "category"
                  }
                  onClick={() =>
                    setCategory(item)
                  }
                >
                  {item}
                </button>
              )
            )}
          </div>

          {filteredProjects.length === 0 ? (
            <div className="empty-state">
              <div>
                📂
              </div>

              <h3>
                No projects yet
              </h3>

              <p>
                Be the first to create a
                project on CollabSpace.
              </p>

              <button
                className="primary-btn"
                onClick={() =>
                  setPage("create")
                }
              >
                Create First Project
              </button>
            </div>
          ) : (
            <div className="project-grid">
              {filteredProjects.map(
                (project) => (
                  <div
                    className="project-card"
                    key={project.id}
                  >
                    {/* PROJECT IMAGE / ICON */}

                    <div className="project-top">
                      <div className="project-icon">
                        {project.image ? (
                          <img
                            src={
                              project.image
                            }
                            alt={
                              project.name
                            }
                          />
                        ) : (
                          "🚀"
                        )}
                      </div>

                      {(project.featured ===
                        1 ||
                        project.featured ===
                          true) && (
                        <span className="featured-badge">
                          ⭐ Featured
                        </span>
                      )}
                    </div>

                    {/* CATEGORY */}

                    <span className="project-category">
                      {project.category}
                    </span>

                    {/* PROJECT NAME */}

                    <h3>
                      {project.name}
                    </h3>

                    {/* DESCRIPTION */}

                    <p>
                      {
                        project.description
                      }
                    </p>

                    {/* SKILLS */}

                    <div className="skills">
                      {String(
                        project.skills || ""
                      )
                        .split(",")
                        .map(
                          (
                            skill,
                            index
                          ) => (
                            <span
                              key={`${skill}-${index}`}
                            >
                              {skill.trim()}
                            </span>
                          )
                        )}
                    </div>

                    {/* FOOTER */}

                    <div className="project-footer">
                      <span>
                        👥{" "}
                        {project.team_size ||
                          1}{" "}
                        members
                      </span>

                      <button
                        className="view-btn"
                        onClick={() =>
                          openProject(
                            project
                          )
                        }
                      >
                        View →
                      </button>
                    </div>
                  </div>
                )
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default App;
