import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const Preloader: React.FC = () => {
    // If we've already shown the intro in this session, don't render anything
    // (This works fine because of client:only="react")
    if (typeof window !== 'undefined' && sessionStorage.getItem('intro_shown')) {
        return null;
    }

    const containerRef = useRef<HTMLDivElement>(null);
    const brandTextRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        // If already shown, ensure scroll is unlocked and do nothing (React might render briefly before we return null on re-render, but we catch it here too)
        if (sessionStorage.getItem('intro_shown')) {
            if (containerRef.current) containerRef.current.style.display = 'none';
            document.body.style.overflow = 'auto';
            return;
        }

        if (!containerRef.current) return;

        // Remove static loader curtain once React mounts
        const staticLoader = document.getElementById('initial-loader');
        if (staticLoader) staticLoader.remove();

        // Lock body scroll
        document.body.style.overflow = 'hidden';

        // --- Three.js Setup ---
        let scene: THREE.Scene, camera: THREE.PerspectiveCamera, renderer: THREE.WebGLRenderer;
        let composer: EffectComposer;
        let clock: THREE.Clock;
        let lightningGroup: THREE.Group;
        let targetRotationX = 0, targetRotationY = 0;
        let isDragging = false;
        let animationId: number;
        let brandIntensity = 0.8;
        let nextStrikeTime = 0;

        try {
            scene = new THREE.Scene();
            const bgColor = 0x02020a;
            scene.background = new THREE.Color(bgColor);
            scene.fog = new THREE.FogExp2(bgColor, 0.002);

            camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
            camera.position.z = 130;

            renderer = new THREE.WebGLRenderer({
                antialias: false,
                powerPreference: "high-performance",
                stencil: false,
                depth: false
            });
            renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
            renderer.setSize(window.innerWidth, window.innerHeight);
            renderer.toneMapping = THREE.ReinhardToneMapping;
            renderer.toneMappingExposure = 3.0;
            containerRef.current.appendChild(renderer.domElement);

            clock = new THREE.Clock();
            lightningGroup = new THREE.Group();
            scene.add(lightningGroup);

            // Post-processing
            const renderScene = new RenderPass(scene, camera);
            const bloomPass = new UnrealBloomPass(
                new THREE.Vector2(window.innerWidth, window.innerHeight),
                2.5,  // strength
                0.4,  // radius
                0.0   // threshold
            );

            composer = new EffectComposer(renderer);
            composer.addPass(renderScene);
            composer.addPass(bloomPass);

            const outputPass = new OutputPass();
            composer.addPass(outputPass);
        } catch (e) {
            console.error("Three.js initialization failed:", e);
            // Emergency fallback: unlock and hide immediately
            document.body.style.overflow = 'auto';
            if (containerRef.current) containerRef.current.style.display = 'none';
            return;
        }

        // --- Lightning Logic ---
        const createLightningPath = (start: THREE.Vector3, end: THREE.Vector3, iterations: number, offset: number) => {
            let points = [start, end];
            for (let i = 0; i < iterations; i++) {
                let newPoints = [];
                for (let j = 0; j < points.length - 1; j++) {
                    const p1 = points[j];
                    const p2 = points[j + 1];
                    const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
                    const dir = new THREE.Vector3().subVectors(p2, p1).normalize();
                    let normal = new THREE.Vector3(1, 0, 0).cross(dir).normalize();
                    if (normal.length() === 0) normal.set(0, 1, 0);
                    const binormal = new THREE.Vector3().crossVectors(dir, normal).normalize();
                    mid.add(normal.multiplyScalar((Math.random() - 0.5) * offset));
                    mid.add(binormal.multiplyScalar((Math.random() - 0.5) * offset));
                    newPoints.push(p1, mid);
                }
                newPoints.push(points[points.length - 1]);
                points = newPoints;
                offset *= 0.5;
            }
            return points;
        };

        const createLayeredLine = (points: THREE.Vector3[], color: number, thicknessScale = 1.0) => {
            const group = new THREE.Group();
            const layers = [
                { s: 0.0, o: 1.0, c: 0xffffff },
                { s: 0.2 * thicknessScale, o: 0.9, c: 0xffffff },
                { s: 0.5 * thicknessScale, o: 0.7, c: color },
                { s: 1.2 * thicknessScale, o: 0.4, c: color },
                { s: 2.2 * thicknessScale, o: 0.2, c: color },
                { s: 3.5 * thicknessScale, o: 0.1, c: color }
            ];
            layers.forEach(layer => {
                const geometry = new THREE.BufferGeometry().setFromPoints(points.map(p => {
                    const jitter = new THREE.Vector3((Math.random() - 0.5) * layer.s, (Math.random() - 0.5) * layer.s, (Math.random() - 0.5) * layer.s);
                    return p.clone().add(jitter);
                }));
                const material = new THREE.LineBasicMaterial({ color: layer.c, transparent: true, opacity: layer.o });
                group.add(new THREE.Line(geometry, material));
            });
            return group;
        };

        const spawnDendriticBolt = (start: THREE.Vector3, end: THREE.Vector3, depth = 0, color: number) => {
            const points = createLightningPath(start, end, depth === 0 ? 6 : 4, depth === 0 ? 35 : 12);
            const boltScale = depth === 0 ? 1.4 : 0.6 / (depth || 1);
            const boltGroup = createLayeredLine(points, color, boltScale);
            lightningGroup.add(boltGroup);

            if (depth === 0) {
                brandIntensity = 2.0;
            }

            if (depth < 2) {
                const branchCount = depth === 0 ? 6 : 2;
                for (let i = 0; i < branchCount; i++) {
                    const idx = Math.floor(Math.random() * (points.length - 10)) + 5;
                    const bStart = points[idx];
                    const pDir = new THREE.Vector3().subVectors(points[idx + 1] || points[idx], points[idx]).normalize();
                    const bEnd = bStart.clone().add(pDir.clone().applyAxisAngle(new THREE.Vector3(0, 0, 1), (Math.random() - 0.5) * Math.PI * 0.6).multiplyScalar((40 + Math.random() * 40) / (depth + 1)));
                    spawnDendriticBolt(bStart, bEnd, depth + 1, color);
                }
            }

            const duration = 0.15 + Math.random() * 0.2;
            const startTime = clock.getElapsedTime();

            const updateOpacity = () => {
                const ratio = 1 - ((clock.getElapsedTime() - startTime) / duration);
                if (ratio <= 0) {
                    lightningGroup.remove(boltGroup);
                    boltGroup.traverse((c: any) => {
                        if (c.geometry) c.geometry.dispose();
                        if (c.material) c.material.dispose();
                    });
                    return; // Stop updating this bolt
                }
                boltGroup.traverse((c: any) => {
                    if (c.material) c.material.opacity = ratio * (Math.random() > 0.2 ? 1.0 : 0.1) * (depth === 0 ? 1.0 : 0.6);
                });
                requestAnimationFrame(updateOpacity);
            };
            updateOpacity(); // Start the loop for this bolt
        };

        // --- Interaction ---
        const onWindowResize = () => {
            if (!camera || !renderer || !composer) return;
            camera.aspect = window.innerWidth / window.innerHeight;
            camera.updateProjectionMatrix();
            renderer.setSize(window.innerWidth, window.innerHeight);
            composer.setSize(window.innerWidth, window.innerHeight);
        };

        const handleMouseDown = () => isDragging = true;
        const handleMouseUp = () => isDragging = false;
        const handleMouseMove = (event: MouseEvent) => {
            if (isDragging) {
                targetRotationY += event.movementX * 0.005;
                targetRotationX += event.movementY * 0.005;
            }
        };

        // --- Animation Loop ---
        const animate = () => {
            animationId = requestAnimationFrame(animate);
            const time = clock.getElapsedTime();

            lightningGroup.rotation.y += (targetRotationY - lightningGroup.rotation.y) * 0.05;
            lightningGroup.rotation.x += (targetRotationX - lightningGroup.rotation.x) * 0.05;

            // Brand Intensity
            if (brandIntensity > 0.8) brandIntensity -= 0.1;
            const flicker = Math.random() > 0.1 ? 1.0 : 0.7;
            const currentOpacity = Math.min(brandIntensity * flicker, 1.0);

            const glowStrength = Math.max(0, (brandIntensity - 0.8) * 15);
            if (brandTextRef.current) {
                brandTextRef.current.style.opacity = currentOpacity.toString();
                brandTextRef.current.style.textShadow = `
                    0 0 ${glowStrength}px rgba(229, 103, 53, 0.9), 
                    0 0 ${glowStrength / 3}px white
                `;
            }

            if (time > nextStrikeTime) {
                const xPos = (Math.random() - 0.5) * 260;
                spawnDendriticBolt(new THREE.Vector3(xPos, 100, (Math.random() - 0.5) * 50), new THREE.Vector3(xPos + (Math.random() - 0.5) * 100, -100, (Math.random() - 0.5) * 50), 0, Math.random() > 0.5 ? 0xbc13fe : 0x00f2ff);
                nextStrikeTime = time + 0.1 + Math.random() * 0.4;
            }

            composer.render();
        };

        // Start
        window.addEventListener('resize', onWindowResize);
        containerRef.current.addEventListener('mousedown', handleMouseDown);
        document.addEventListener('mouseup', handleMouseUp);
        document.addEventListener('mousemove', handleMouseMove);

        animate();

        // --- Completion Logic ---
        // Minimum time for zoom animation (3s) + extra buffer
        // Or wait for window load.
        const minTime = 3500;
        const startTime = Date.now();

        const checkCompletion = () => {
            const elapsed = Date.now() - startTime;
            const remaining = Math.max(0, minTime - elapsed);

            setTimeout(() => {
                // Fade out
                if (containerRef.current) {
                    containerRef.current.style.transition = 'opacity 1s ease-out';
                    containerRef.current.style.opacity = '0';
                }

                // Cleanup after fade
                setTimeout(() => {
                    sessionStorage.setItem('intro_shown', 'true'); // Mark as shown
                    document.body.style.overflow = 'auto'; // Unlock scroll
                    if (containerRef.current) {
                        containerRef.current.style.display = 'none';
                    }
                    // Clean up Three.js resources
                    cleanup();
                }, 1000);
            }, remaining);
        };

        if (document.readyState === 'complete') {
            checkCompletion();
        } else {
            window.addEventListener('load', checkCompletion);
        }

        const cleanup = () => {
            cancelAnimationFrame(animationId);
            window.removeEventListener('resize', onWindowResize);
            document.removeEventListener('mouseup', handleMouseUp);
            document.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('load', checkCompletion);

            if (renderer) renderer.dispose();
            if (composer) composer.dispose();
        };

        return () => {
            cleanup();
            document.body.style.overflow = 'auto'; // Ensure unlock on unmount
        };
    }, []);

    return (
        <div
            ref={containerRef}
            id="preloader-container"
            className="fixed inset-0 z-[2147483647] bg-[#02020a] overflow-hidden touch-none"
        >
            <style>{`
                @keyframes zoomReveal {
                    0% { 
                        transform: translateZ(-500px) scale(0.1); 
                        opacity: 0;
                        filter: blur(20px);
                    }
                    100% { 
                        transform: translateZ(0) scale(1); 
                        opacity: 0.95; 
                        filter: blur(0px);
                    }
                }
            `}</style>
            <div id="brand-container" style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                width: '95%',
                textAlign: 'center',
                pointerEvents: 'none',
                zIndex: 2147483647,
                perspective: '1000px'
            }}>
                <div ref={brandTextRef} id="brand-text" style={{
                    color: '#e56735',
                    fontFamily: "'RocketRinder', sans-serif",
                    textTransform: 'uppercase',
                    letterSpacing: '4px',
                    lineHeight: 0.85,
                    opacity: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    animation: 'zoomReveal 3s cubic-bezier(0.16, 1, 0.3, 1) forwards',
                    textShadow: '0 0 20px rgba(229, 103, 53, 0.9), 0 0 10px white'
                }}>
                    <span className="brand-line-1" style={{
                        fontSize: '22vw',
                        display: 'block',
                        marginBottom: '-2vw'
                    }}>Jaguar</span>
                    <span className="brand-line-2" style={{
                        fontSize: '13vw',
                        display: 'block'
                    }}>Fitness Den</span>
                </div>
            </div>
        </div>
    );
};

export default Preloader;
