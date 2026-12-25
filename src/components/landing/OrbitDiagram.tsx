'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion';
import { BookOpen, Calendar, FileCheck2, Users, Bell, type LucideIcon } from 'lucide-react';
import { alsoInside, features } from '@/lib/siteContent';
import { EASE_OUT } from '@/components/landing/motion';

const CX = 280;
const CY = 280;
const PHOTO_R = 86;

// Server and browser trig can differ in the last float digit, which breaks hydration.
const round = (n: number) => Math.round(n * 100) / 100;

interface OrbitNode {
  label: string;
  icon: LucideIcon;
  angle: number;
  detail: string;
}

interface OrbitRing {
  radius: number;
  seconds: number;
  nodes: OrbitNode[];
}

const rings: OrbitRing[] = [
  {
    radius: 128,
    seconds: 60,
    nodes: [
      { label: 'Notes', icon: BookOpen, angle: 200, detail: features[0].title },
      { label: 'Timetable', icon: Calendar, angle: 20, detail: features[1].title },
    ],
  },
  {
    radius: 206,
    seconds: 95,
    nodes: [
      { label: 'Assignments', icon: FileCheck2, angle: 100, detail: alsoInside[0].body },
      { label: 'Faculty', icon: Users, angle: 220, detail: alsoInside[1].body },
      { label: 'Notices', icon: Bell, angle: 340, detail: alsoInside[2].body },
    ],
  },
];

const allNodes = rings.flatMap((ring) => ring.nodes);
const dialTicks = Array.from({ length: 72 }, (_, i) => i * 5);

export function OrbitDiagram() {
  const reduceMotion = useReducedMotion();
  const [active, setActive] = useState<string | null>(null);
  const activeNode = allNodes.find((node) => node.label === active);

  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const rotateX = useSpring(useTransform(py, [-0.5, 0.5], [7, -7]), { stiffness: 120, damping: 18 });
  const rotateY = useSpring(useTransform(px, [-0.5, 0.5], [-7, 7]), { stiffness: 120, damping: 18 });

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (reduceMotion) return;
    const rect = event.currentTarget.getBoundingClientRect();
    px.set((event.clientX - rect.left) / rect.width - 0.5);
    py.set((event.clientY - rect.top) / rect.height - 0.5);
  };
  const onPointerLeave = () => {
    px.set(0);
    py.set(0);
  };

  return (
    <div className="flex w-full max-w-[560px] flex-col items-center" style={{ perspective: 1200 }}>
      <motion.div
        className="orbit-stage w-full"
        style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
      >
        <svg
          viewBox="0 0 560 560"
          className="h-auto w-full overflow-visible"
          role="img"
          aria-label="IPSA ORBIT at the centre, with Notes, Timetable, Assignments, Faculty and Notices orbiting around it"
        >
          <defs>
            <clipPath id="campus-clip">
              <circle cx={CX} cy={CY} r={PHOTO_R} />
            </clipPath>
          </defs>

          {/* Astrolabe dial */}
          <g className="orbit-dial">
            {dialTicks.map((deg) => {
              const major = deg % 30 === 0;
              const rad = (deg * Math.PI) / 180;
              const r1 = 262;
              const r2 = major ? 250 : 256;
              return (
                <line
                  key={deg}
                  x1={round(CX + r1 * Math.cos(rad))}
                  y1={round(CY + r1 * Math.sin(rad))}
                  x2={round(CX + r2 * Math.cos(rad))}
                  y2={round(CY + r2 * Math.sin(rad))}
                  stroke={major ? 'var(--accent)' : 'var(--line)'}
                  strokeOpacity={major ? 0.7 : 1}
                  strokeWidth={major ? 1.5 : 1}
                />
              );
            })}
          </g>
          <circle cx={CX} cy={CY} r={242} fill="none" stroke="var(--line)" strokeDasharray="2 8" />

          {/* Campus at the centre */}
          <motion.g
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1.1, ease: EASE_OUT }}
            style={{ transformOrigin: `${CX}px ${CY}px`, transformBox: 'view-box' }}
          >
            <circle cx={CX} cy={CY} r={PHOTO_R + 10} fill="none" stroke="var(--accent-2)" strokeOpacity={0.25} />
            <image
              href="/hero/ips-building.jpg"
              x={CX - PHOTO_R * 1.6}
              y={CY - PHOTO_R}
              width={PHOTO_R * 3.2}
              height={PHOTO_R * 2}
              preserveAspectRatio="xMidYMid slice"
              clipPath="url(#campus-clip)"
            />
            <circle cx={CX} cy={CY} r={PHOTO_R} fill="none" stroke="var(--accent-2)" strokeWidth={2} />
            <rect x={CX - 40} y={CY + PHOTO_R - 14} width={80} height={28} rx={14} fill="var(--accent-2)" />
            <text
              x={CX}
              y={CY + PHOTO_R + 5}
              textAnchor="middle"
              fontSize={14}
              fontWeight={800}
              letterSpacing={2}
              fill="var(--on-accent)"
            >
              ORBIT
            </text>
          </motion.g>

          {rings.map((ring, ringIndex) => (
            <g key={ring.radius} className="orbit-ring" style={{ ['--orbit-time' as string]: `${ring.seconds}s` }}>
              <motion.circle
                cx={CX}
                cy={CY}
                r={ring.radius}
                fill="none"
                stroke="var(--accent)"
                strokeOpacity="0.4"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1.6, ease: EASE_OUT, delay: 0.3 + ringIndex * 0.25 }}
              />
              {ring.nodes.map((node, nodeIndex) => {
                const rad = (node.angle * Math.PI) / 180;
                const x = round(CX + ring.radius * Math.cos(rad));
                const y = round(CY + ring.radius * Math.sin(rad));
                const Icon = node.icon;
                const isActive = active === node.label;
                return (
                  <g key={node.label} transform={`translate(${x} ${y})`}>
                    <g className="orbit-upright">
                      <motion.g
                        initial={{ opacity: 0, scale: 0.6 }}
                        animate={{ opacity: 1, scale: isActive ? 1.12 : 1 }}
                        transition={{ duration: 0.6, ease: EASE_OUT, delay: active ? 0 : 0.9 + ringIndex * 0.3 + nodeIndex * 0.12 }}
                        tabIndex={0}
                        aria-label={`${node.label}: ${node.detail}`}
                        className="cursor-pointer outline-none"
                        onPointerEnter={() => setActive(node.label)}
                        onPointerLeave={() => setActive(null)}
                        onFocus={() => setActive(node.label)}
                        onBlur={() => setActive(null)}
                      >
                        {isActive && <circle r={38} fill="var(--accent)" fillOpacity={0.12} />}
                        <circle
                          r={27}
                          fill={isActive ? 'var(--accent)' : 'var(--panel)'}
                          stroke="var(--accent)"
                          strokeWidth={1.5}
                        />
                        <Icon
                          x={-12}
                          y={-12}
                          width={24}
                          height={24}
                          stroke={isActive ? 'var(--on-accent)' : 'var(--accent)'}
                          strokeWidth={1.8}
                        />
                        <text
                          y={48}
                          textAnchor="middle"
                          fontSize={17}
                          fontWeight={600}
                          fill="var(--ink)"
                          stroke="var(--page)"
                          strokeWidth={5}
                          paintOrder="stroke"
                        >
                          {node.label}
                        </text>
                      </motion.g>
                    </g>
                  </g>
                );
              })}
            </g>
          ))}
        </svg>
      </motion.div>

      <div className="mt-2 flex h-12 items-center justify-center px-4 text-center" aria-live="polite">
        <AnimatePresence mode="wait">
          <motion.p
            key={activeNode?.label ?? 'idle'}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25 }}
            className="text-sm text-muted"
          >
            {activeNode ? (
              <>
                <span className="font-semibold text-ink">{activeNode.label}</span>
                <span className="mx-2 text-accent" aria-hidden="true">
                  /
                </span>
                {activeNode.detail}
              </>
            ) : (
              <span className="font-mono text-xs uppercase tracking-[0.2em]">IPS Academy, Indore</span>
            )}
          </motion.p>
        </AnimatePresence>
      </div>
    </div>
  );
}
