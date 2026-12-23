import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import "./index.css"
import "./lib/reveal"
import ChatPage from "./pages/chat"

createRoot(document.getElementById("root")!).render(<StrictMode><ChatPage /></StrictMode>)
