'use client';

import { useRef, useEffect, useState, useMemo } from 'react';
import ForceGraph3D from 'react-force-graph-3d';
import { getAllCandidates, type CandidateProfile } from '@/lib/store';
import { fetchAllCandidates } from '@/lib/db';
import * as THREE from 'three';

function makeLabelSprite(label: string, isSkill: boolean) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  canvas.width = 256;
  canvas.height = 64;

  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = isSkill ? '#18181B' : '#111113';
    ctx.strokeStyle = isSkill ? '#52525B' : '#10B981';
    ctx.lineWidth = 2;

    const r = 10;
    const x = 8;
    const y = 10;
    const w = canvas.width - 16;
    const h = canvas.height - 20;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isSkill ? '#FAFAFA' : '#34D399';
    ctx.font = '600 20px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const clipped = label.length > 18 ? `${label.slice(0, 17)}…` : label;
    ctx.fillText(clipped, canvas.width / 2, canvas.height / 2 + 1);
  }

  const texture = new THREE.CanvasTexture(canvas);
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(28, 7, 1);
  return sprite;
}

export default function KnowledgeGraph() {
  const fgRef = useRef();
  const containerRef = useRef<HTMLDivElement>(null);
  const [candidates, setCandidates] = useState<CandidateProfile[]>([]);
  const [size, setSize] = useState<{ width: number; height: number }>({
    width: 900,
    height: 560,
  });

  useEffect(() => {
    setCandidates(getAllCandidates());
    fetchAllCandidates({ autoSeed: false })
      .then((rows) => {
        if (rows.length > 0) setCandidates(rows);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize({
          width: Math.floor(rect.width),
          height: Math.floor(rect.height),
        });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const graphData = useMemo(() => {
    const nodes: any[] = [];
    const links: any[] = [];

    const skills = [
      'React',
      'Python',
      'Node.js',
      'System Design',
      'TypeScript',
      'Next.js',
      'AWS',
      'Go',
      'Kubernetes',
      'Kafka',
    ];

    skills.forEach((skill) => {
      nodes.push({ id: skill, group: 'skill', name: skill, val: 5 });
    });

    candidates.forEach((candidate) => {
      nodes.push({
        id: candidate.id,
        group: 'candidate',
        name: candidate.candidateName,
        val: 3,
      });

      const kbLower = candidate.candidateKnowledgeBase?.toLowerCase() || '';
      skills.forEach((skill) => {
        if (kbLower.includes(skill.toLowerCase())) {
          links.push({ source: candidate.id, target: skill, value: 1 });
        }
      });
    });

    return { nodes, links };
  }, [candidates]);

  return (
    <div
      ref={containerRef}
      className="w-full relative h-[560px] bg-[#09090B] overflow-hidden"
    >
      <ForceGraph3D
        ref={fgRef}
        width={size.width}
        height={size.height}
        graphData={graphData}
        nodeLabel="name"
        linkColor={() => '#52525B'}
        linkWidth={1.2}
        nodeThreeObject={(node: any) =>
          makeLabelSprite(node.name, node.group === 'skill')
        }
        backgroundColor="#09090B"
      />
    </div>
  );
}
