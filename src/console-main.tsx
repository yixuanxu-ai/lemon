import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import "./index.css"
import "./lib/reveal"
import ConsolePage from "./pages/console"

createRoot(document.getElementById("root")!).render(<StrictMode><ConsolePage /></StrictMode>)
