
import { useState } from "react";
import "./styles.css";

export default function App() {
  const [activePage, setActivePage] = useState("Home");
  const [count, setCount] = useState(0);

  const menuItems = ["Home", "About", "Destinations", "Contact"];

  function navigate(item) {
    setActivePage(item);

    document.getElementById(item.toLowerCase())?.scrollIntoView({
      behavior: "smooth",
    });
  }

  return (
    <div className="travelwise">

      <header className="navbar">
        <div className="logo">
          <span className="plane">✈</span>
          TravelWise
        </div>

        <nav>
          {menuItems.map((item) => (
            <button
              key={item}
              className={
                activePage === item ? "nav-link active" : "nav-link"
              }
              onClick={() => navigate(item)}
            >
              {item}
            </button>
          ))}
        </nav>
      </header>

      <main>
        <section className="hero" id="home">
          <div className="hero-content">
            <h1>
              Welcome to
              <span>TravelWise</span>
            </h1>

            <p>
              Discover amazing places, plan your perfect trip,
              <br />
              and create unforgettable memories.
            </p>

            <button
              className="explore-btn"
              onClick={() => navigate("Destinations")}
            >
              Explore Now <span>→</span>
            </button>
          </div>
        </section>

        <section className="info-section" id="about">
          <h2>About TravelWise</h2>
          <p>
            TravelWise helps you discover beautiful destinations
            and plan memorable journeys around the world.
          </p>
        </section>

        <section className="info-section destinations" id="destinations">
          <h2>Explore Destinations</h2>

          <div className="destination-grid">
            <div className="destination-card">
              <div className="destination-icon">🏔️</div>
              <h3>Mountains</h3>
              <p>Discover peaceful mountain destinations.</p>
            </div>

            <div className="destination-card">
              <div className="destination-icon">🏖️</div>
              <h3>Beaches</h3>
              <p>Enjoy beautiful beaches and sunsets.</p>
            </div>

            <div className="destination-card">
              <div className="destination-icon">🏙️</div>
              <h3>Cities</h3>
              <p>Explore exciting cities and cultures.</p>
            </div>
          </div>

          <div className="counter">
            <h3>Travel ideas explored: {count}</h3>
            <button onClick={() => setCount(count + 1)}>
              Explore another idea
            </button>
            <button onClick={() => setCount(0)}>
              Reset
            </button>
          </div>
        </section>

        <section className="info-section" id="contact">
          <h2>Contact Us</h2>
          <p>Start planning your next adventure with TravelWise.</p>
          <a href="mailto:hello@travelwise.example">
            hello@travelwise.example
          </a>
        </section>
      </main>

      <footer>
        © 2026 TravelWise. All rights reserved.
      </footer>

    </div>
  );
}
