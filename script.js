import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 100);
camera.position.set(5, 5, 7);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);

const COLORS = {
    right: 0xff0000,   //red
    left: 0xff8000,     //orange
    top: 0xffffff,     //white
    bottom: 0xffff00, //yellow
    front: 0x00cc00,  //green
    back: 0x0000ff,    //blue
    inside: 0x111111   //black 
};

const mat = (color) =>new THREE.MeshBasicMaterial({color});

const cubeGroup = new THREE.Group(); 
scene.add(cubeGroup);
const cubies =[];

for (let x= -1; x <= 1; x++) {
 for (let y= -1; y <= 1;y++){
   for (let z=-1; z<= 1; z++){
    const cubie = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.95, 0.95) ,
        [
            mat(x=== 1 ? COLORS.right : COLORS.inside),
            mat(x=== -1 ? COLORS.left : COLORS.inside),
            mat(y=== 1 ? COLORS.top : COLORS.inside),
            mat(y === -1 ? COLORS.bottom : COLORS.inside),
            mat(z === 1 ? COLORS.front : COLORS.inside),
            mat(z === -1 ? COLORS.back : COLORS.inside)
        ]
    );
    cubie.position.set(x, y, z);
    cubeGroup.add(cubie);
    cubies.push(cubie)
   }
 }
}

let isMoving = false;
let primeMode = false;
let history = [];
let recording = true;
let timeReady = false;
let startTime = null, clock = null;
let moveCount = 0;

window.togglePrime = function() {
    primeMode = !primeMode;
    document.getElementById('prime').style.background = primeMode ?
    'orange' : '';
};

window.move = function(face) {
    if (isMoving) return;
    isMoving = true;
    if (timeReady || startTime) {
        moveCount++;
        document.getElementById('moves').textContent = 'Moves: ' +  moveCount;
    }
    if (timeReady) {
        startTimer();
        timeReady = false;
    }

    const moves = {
        R: { axis: 'x', layer: 1 , dir: -1},
        L: { axis: 'x', layer: -1, dir: 1},
        U: { axis: 'y', layer: 1, dir: -1},
        D: { axis: 'y', layer: -1, dir: 1},
        F: { axis: 'z', layer: 1, dir: -1},
        B: { axis: 'z', layer: -1, dir: 1},
        M: { axis: 'x', layer: 0, dir: 1},
        E: { axis: 'y', layer: 0, dir: 1},
        S: { axis: 'z', layer:0, dir: -1}
    };

    let axis = moves[face].axis;
    let layer = moves[face].layer;
    let dir = moves[face].dir

    if (primeMode) {
        dir *= -1;
        primeMode = false;
        document.getElementById('prime').style.background ='';
    }

    if (recording) history.push({ face: face, prime:dir !=+ moves[face].dir });

    const selected = cubies.filter(c => Math.round(c.position[axis]) === layer);
    const pivot = new THREE.Group();
    scene.add(pivot);
    selected.forEach(c => pivot.attach(c));

    let angle = 0;
    const target = dir * Math.PI / 2;
    const step = target / 15;

    function turn() {
        pivot.rotation[axis] += step;
        angle += step;
        if (Math.abs(angle) < Math.abs(target)) {
            requestAnimationFrame(turn);
        } else {
            pivot.rotation[axis] = target;
            pivot.updateMatrixWorld();
            selected.forEach(c => {
                cubeGroup.attach(c);
                c.position.x = Math.round(c.position.x);
                c.position.y = Math.round(c.position.y);
                c.position.z = Math.round(c.position.z);
            });
            scene.remove(pivot);
            isMoving = false;
        }
    }
    turn();
};

window.undo = function() {
    if (isMoving || history.length === 0) return;
    let last = history.pop();
    recording = false;
    primeMode = !last.prime;
    move(last.face);
    recording = true;
};


window.reverseAll = function() {
    let timer = setInterval(function() {
        if (isMoving) return;
        if (history.length === 0) {
            clearInterval(timer);
            stopTimer();
            return;
        }
        undo();
    }, 300)
};

window.scramble = function() {
    if (isMoving) return;
    resetTimer();
    moveCount = 0;
    document.getElementById('moves').textContent ='Moves: 0;'
    let count = 0;
    let last = '';
    let faces = ['R', 'U', 'F', 'L', 'D','B'];
    let t = setInterval(function() {
        if (isMoving) return;
        if (count >= 20) {
            clearInterval(t);
            timeReady = true;
            return;
        }
        let face;
        do {
            face = faces[Math.floor(Math.random() *6)];
        } while (face === last);
        move (face);
        last = face;
        count++;
    }, 300);
};

function startTimer() {
    timeReady = false;
    startTime = Date.now();
    clock = setInterval(function() {
        let t = (Date.now() - startTime) / 1000;
        document.getElementById('timer').textContent = t.toFixed(1);
    }, 100);
}

window.stopTimer = function() {
    clearInterval(clock);
    startTime = null;
};

function resetTimer() {
    stopTimer();
    timeReady = false;
    document.getElementById('timer').textContent = 'Time: 0.0';
}
const raycaster = new THREE.Raycaster();
let dragInfo = null;
renderer.domElement.addEventListener('pointerdown', function(e){
    const mouse = new THREE.Vector2(
        (e.clientX/innerWidth)*2-1, -(e.clientY/innerHeight)*2+1);
        raycaster.setFromCamera(mouse, camera);
        const hit = raycaster.intersectObjects(cubies)[0];
        if (!hit) return;
        const normal = 
        hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
        normal.x = Math.round(normal.x);
        normal.y = Math.round(normal.y);
        normal.z = Math.round(normal.z);
        dragInfo = { cubie:hit.object, normal:normal, startX:e.clientX, startY:e.clientY, done:false };
        controls.enabled = false;
});

window.addEventListener('pointermove', function(e){
    if (!dragInfo || dragInfo.done) return;
    const dx = e.clientX - dragInfo.startX;
    const dy = e.clientY - dragInfo.startY;
    if (Math.abs(dx) < 25 && Math.abs(dy) < 25) return;
    dragInfo.done = true;
    const right = new
    THREE.Vector3().setFromMatrixColumn(camera.matrix, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrix,1);
    const drag3D = right.multiplyScalar(dx).add(up.multiplyScalar(- dy)).normalize();
    const axisVec = new THREE.Vector3().crossVectors(dragInfo.normal,drag3D);
    const comps = {x:Math.abs(axisVec.x), y:Math.abs(axisVec.y),z:Math.abs(axisVec.z)};
    const axis = Object.keys(comps).reduce((a, b) => comps[a] > comps[b] ? a : b);
    const layer = Math.round(dragInfo.cubie.position[axis]);
    const dir = axisVec[axis] > 0 ? 1 : -1;
    const faceMap = {x:{'1':'R','0':'M','-1':'L'},
     y:{'1':'U','0':'E','-1':'D'},
      z:{'1':'F','0':'S','-1':'B'}};
    const baseDirs = {R:-1, M:1, L:1, U:-1, E:1, D:1, F:-1, S:-1, B:1};
    const face = faceMap[axis][layer];
    primeMode = (dir !== baseDirs[face]);
    move(face); 
});

window.addEventListener('pointerup', function() {
    dragInfo = null;
    controls.enabled = true;
});

function animate() {
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', function() {
    camera.aspect =window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});