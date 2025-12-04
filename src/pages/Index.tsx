import { AudioVisualizer } from '@/components/visualizer/AudioVisualizer';
import { Helmet } from 'react-helmet-async';

const Index = () => {
  return (
    <>
      <Helmet>
        <title>3D Audio Visualizer - Immersive Sound Experience</title>
        <meta name="description" content="Experience music like never before with our immersive 3D audio visualizer. Upload your tracks or use your microphone for real-time visualization." />
      </Helmet>
      <main>
        <AudioVisualizer />
      </main>
    </>
  );
};

export default Index;
