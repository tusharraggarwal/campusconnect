import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { installClickEffects } from "./clickFx";
import "./styles.css";

installClickEffects();

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode><App /></React.StrictMode>
);
