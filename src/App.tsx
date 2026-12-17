import { AudioVisualizer } from "@/components/visualizer/AudioVisualizer";

// The whole app is the visualizer: no routes, menus or pop-ups.
const App = () => (
  <main>
    <AudioVisualizer />
  </main>
);

export default App;
