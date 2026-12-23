import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import "./index.css"
import "./lib/reveal"
import StatusPage from "./pages/status"

createRoot(document.getElementById("root")!).render(<StrictMode><StatusPage /></StrictMode>)
