import { createRoot } from "react-dom/client";
import { App } from "./app";
import { connect } from "./store";

createRoot(document.getElementById("root")!).render(<App />);
await connect();
