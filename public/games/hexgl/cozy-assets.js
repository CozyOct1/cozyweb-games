/* Original CozyWeb art for the translated HexGL build. */
(function () {
  'use strict';

  function plate(geometry, outline, depth, paint) {
    const origin = geometry.vertices.length;
    for (const point of outline) geometry.vertices.push(new THREE.Vector3(...point));
    for (const [x, y, z] of outline) geometry.vertices.push(new THREE.Vector3(x, y - depth, z));

    function triangle(a, b, c, color) {
      const face = new THREE.Face3(origin + a, origin + b, origin + c);
      face.color.setHex(color);
      geometry.faces.push(face);
      geometry.faceVertexUvs[0].push([
        new THREE.Vector2(0, 0), new THREE.Vector2(1, 0), new THREE.Vector2(0, 1)
      ]);
    }

    const count = outline.length;
    for (let index = 1; index < count - 1; index++) {
      triangle(0, index, index + 1, paint[0]);
      triangle(count, count + index + 1, count + index, paint[2]);
    }
    for (let index = 0; index < count; index++) {
      const next = (index + 1) % count;
      triangle(index, count + index, count + next, paint[1]);
      triangle(index, count + next, next, paint[1]);
    }
  }

  bkcore.hexgl.createCozyShip = function () {
    const geometry = new THREE.Geometry();
    plate(geometry, [
      [0, .6, 4.4], [1.55, .95, 1.5], [2.05, .8, -2.35], [1.1, .65, -3.85],
      [-1.1, .65, -3.85], [-2.05, .8, -2.35], [-1.55, .95, 1.5]
    ], .72, [0x7cd9e8, 0x285870, 0x14384d]);
    plate(geometry, [
      [0, 1.08, 2.7], [.75, 1.6, .45], [.66, 1.1, -1.75], [-.66, 1.1, -1.75], [-.75, 1.6, .45]
    ], .18, [0x162d4a, 0x417394, 0x162d4a]);
    plate(geometry, [
      [1.35, .7, .7], [3.1, .45, -1.1], [3.55, .34, -3.05], [1.45, .62, -2.65]
    ], .25, [0xf7b78a, 0x915e58, 0x344f60]);
    plate(geometry, [
      [-1.35, .7, .7], [-1.45, .62, -2.65], [-3.55, .34, -3.05], [-3.1, .45, -1.1]
    ], .25, [0xf7b78a, 0x915e58, 0x344f60]);
    plate(geometry, [
      [0, .84, -.7], [.63, .81, -2.1], [.46, .82, -3.55], [-.46, .82, -3.55], [-.63, .81, -2.1]
    ], .13, [0xdafcff, 0x5296a6, 0x14384d]);
    geometry.computeFaceNormals();
    geometry.computeVertexNormals();
    return geometry;
  };

  function texture(draw, width = 512, height = 512) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    draw(canvas.getContext('2d'));
    const map = new THREE.Texture(canvas);
    map.needsUpdate = true;
    return map;
  }

  bkcore.hexgl.createCozyStartBanner = function () {
    return texture((ctx) => {
      ctx.fillStyle = '#101c2a';
      ctx.fillRect(0, 0, 512, 128);
      ctx.fillStyle = '#3d929e';
      ctx.fillRect(0, 10, 512, 5);
      ctx.fillRect(0, 113, 512, 5);
      ctx.fillStyle = '#effcff';
      ctx.font = '800 76px system-ui, "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('起点', 256, 69);
    }, 512, 128);
  };

  bkcore.hexgl.createCozyTrackMaps = function (normalMapping) {
    const diffuse = texture((ctx) => {
      ctx.fillStyle = '#465873';
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = '#8997a8';
      ctx.fillRect(0, 0, 310, 154);
      ctx.fillStyle = '#142030';
      ctx.fillRect(310, 0, 202, 154);
      for (let lane = 0; lane < 6; lane++) {
        const x = Math.round(lane * 512 / 6);
        ctx.fillStyle = lane % 2 ? '#34475b' : '#25374c';
        ctx.fillRect(x + 2, 157, 83, 355);
        ctx.fillStyle = lane === 1 || lane === 2 ? '#66d4dc' : '#556c85';
        ctx.fillRect(x + 7, 157, 2, 355);
        ctx.fillRect(x + 76, 157, 2, 355);
        for (let row = 166; row < 512; row += 86) {
          ctx.fillStyle = '#26374b';
          ctx.fillRect(x + 11, row, 61, 70);
          ctx.fillStyle = '#5b7188';
          ctx.fillRect(x + 17, row + 5, 49, 2);
          ctx.fillStyle = lane === 1 || lane === 2 ? '#97e9f0' : '#445c75';
          ctx.fillRect(x + 38, row + 16, 6, 35);
        }
      }
    });
    if (!normalMapping) return { diffuse };
    const normal = texture((ctx) => {
      ctx.fillStyle = '#8080ff';
      ctx.fillRect(0, 0, 512, 512);
    });
    const specular = texture((ctx) => {
      ctx.fillStyle = '#555';
      ctx.fillRect(0, 0, 512, 512);
    });
    return { diffuse, normal, specular };
  };
})();
