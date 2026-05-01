import React, { useState, useEffect, useRef } from 'react';
import * as tf from '@tensorflow/tfjs';
import * as mobilenet from '@tensorflow-models/mobilenet';
import { gsap } from 'gsap';
import axios from 'axios';
import './App.css';

function App() {
  const [modeloIA, setModeloIA] = useState(null);
  const [predicoes, setPredicoes] = useState([]);
  const [localizacao, setLocalizacao] = useState(null);
  const [audioAtivo, setAudioAtivo] = useState(false);
  const [status, setStatus] = useState('Carregando modelo de IA...');
  
  const videoRef = useRef(null);
  const resultadoRef = useRef(null);

  // 1. Carregar o Modelo da Web IA (MobileNet para interpretação de imagem)
  useEffect(() => {
    async function carregarModelo() {
      await tf.ready();
      const modeloCarregado = await mobilenet.load();
      setModeloIA(modeloCarregado);
      setStatus('Modelo IA pronto. Ative os sensores.');
    }
    carregarModelo();
  }, []);

  // Animação GSAP sempre que as predições mudarem
  useEffect(() => {
    if (predicoes.length > 0 && resultadoRef.current) {
      gsap.fromTo(
        resultadoRef.current,
        { opacity: 0, y: 50 },
        { opacity: 1, y: 0, duration: 0.8, ease: "back.out(1.7)" }
      );
    }
  }, [predicoes]);

  // 2. Ativar Inputs de Mídia e Sensores (Câmera, Áudio, Geolocalização)
  const ativarSensores = async () => {
    try {
      // Input 1 e 2: Câmera e Áudio
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setAudioAtivo(stream.getAudioTracks().length > 0);

      // Input 3: Geolocalização
      if ("geolocation" in navigator) {
        navigator.geolocation.getCurrentPosition(
          (position) => {
            setLocalizacao({
              lat: position.coords.latitude,
              lon: position.coords.longitude
            });
          },
          (error) => console.error("Erro no GPS:", error)
        );
      }

      setStatus('Sensores ativos. Pronto para analisar.');
    } catch (err) {
      console.error("Erro ao acessar sensores:", err);
      setStatus('Erro ao acessar câmera ou microfone.');
    }
  };

  // 3. Executar Web IA na imagem da câmera
  const analisarImagem = async () => {
    if (modeloIA && videoRef.current && videoRef.current.readyState === 4) {
      setStatus('Analisando...');
      const resultados = await modeloIA.classify(videoRef.current);
      setPredicoes(resultados);
      setStatus('Análise concluída.');
    }
  };

  // 4. Salvar no Backend (Node.js + MongoDB)
  const salvarDados = async () => {
    try {
      const payload = {
        predicoesIA: predicoes,
        localizacao: localizacao,
        audioAtivo: audioAtivo
      };
      await axios.post('http://localhost:5000/api/salvar-analise', payload);
      alert('Dados salvos no MongoDB com sucesso!');
    } catch (error) {
      console.error('Erro ao salvar:', error);
      alert('Erro ao conectar com o backend.');
    }
  };

  return (
    <div className="container">
      <h1>Desafio Front-end: IA & Sensores</h1>
      <p className="status">{status}</p>

      <div className="painel-controle">
        <button onClick={ativarSensores} className="btn verde">1. Ativar Sensores</button>
        <button onClick={analisarImagem} className="btn azul" disabled={!modeloIA}>2. Analisar com IA</button>
        <button onClick={salvarDados} className="btn roxo" disabled={predicoes.length === 0}>3. Salvar no Banco</button>
      </div>

      <div className="midia-container">
        <video ref={videoRef} autoPlay playsInline muted className="video-feed" />
        
        <div className="sensores-info">
          <h3>Status dos Sensores:</h3>
          <p>🎤 Áudio Capturado: {audioAtivo ? "Sim" : "Não"}</p>
          <p>🌍 GPS: {localizacao ? `${localizacao.lat.toFixed(2)}, ${localizacao.lon.toFixed(2)}` : "Buscando..."}</p>
        </div>
      </div>

      {predicoes.length > 0 && (
        <div className="resultados-ia" ref={resultadoRef}>
          <h3>Resultados da Interpretação (Web IA):</h3>
          <ul>
            {predicoes.map((p, index) => (
              <li key={index}>
                <strong>{p.className}</strong> - Certeza: {(p.probability * 100).toFixed(2)}%
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default App;
