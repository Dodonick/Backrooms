import { Visibility } from './visibility.js?v=0.7.0';
import { graphics } from './game.js?v=0.7.0';
import { worldVertex, worldFragment, screenVertex, screenFragment } from './shaders.js?v=0.7.0';
import { bake } from './lighting.js?v=0.7.0';
import { architecture } from './geometry.js?v=0.7.0';

// GL resources live here. The simulation owns no handles and can be tested in Node.
export async function makeRenderer(canvas, level, assets) {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    powerPreference: 'high-performance',
  });
  if (!gl)
    throw Error(
      'WebGL 2 ist nicht verfügbar. Öffne das Spiel in einem Browser mit aktivierter Hardwarebeschleunigung.'
    );
  const resources = [];
  function keep(object, method) {
    resources.push(() => gl[method](object));
    return object;
  }
  function dispose() {
    gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(null);
    while (resources.length) resources.pop()();
  }
  try {
    function program(vertex, fragment) {
      const p = keep(gl.createProgram(), 'deleteProgram');
      for (const [type, src] of [
        [gl.VERTEX_SHADER, vertex],
        [gl.FRAGMENT_SHADER, fragment],
      ]) {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
          const message = gl.getShaderInfoLog(s);
          gl.deleteShader(s);
          throw Error(message);
        }
        gl.attachShader(p, s);
        gl.deleteShader(s);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
      const loc = {};
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
        const n = gl.getActiveUniform(p, i).name;
        loc[n] = gl.getUniformLocation(p, n);
      }
      return { p, loc };
    }
    const main = program(worldVertex, worldFragment),
      post = program(screenVertex, screenFragment);
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    function texture(slot, repeat, mip) {
      const t = keep(gl.createTexture(), 'deleteTexture');
      gl.activeTexture(gl.TEXTURE0 + slot);
      gl.bindTexture(gl.TEXTURE_2D, t);
      for (const wrap of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
        gl.texParameteri(gl.TEXTURE_2D, wrap, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      gl.texParameteri(
        gl.TEXTURE_2D,
        gl.TEXTURE_MIN_FILTER,
        mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR
      );
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

      return t;
    }
    const images = await Promise.all(
      ['wall', 'carpet', 'tile', 'dirt'].map(async (name) => {
        const img = new Image();
        img.src = assets[name];
        try {
          await img.decode();
        } catch {
          throw Error('Textur fehlt oder ist beschädigt. Prüfe ' + name + '.jpg im Upload.');
        }
        return img;
      })
    );
    const light = bake(level);
    gl.useProgram(main.p);
    const materials = [];
    images.forEach((img, j) => {
      materials.push(texture(j, true, true));
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.uniform1i(main.loc[['wall', 'rug', 'tile', 'dirt'][j]], j);
    });
    texture(4, false, false);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      light.width,
      light.height,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      light.pixels
    );
    gl.uniform1i(main.loc.lightAtlas, 4);
    gl.uniform4fv(main.loc.extent, light.extent);
    gl.uniform2fv(main.loc.leakOrigin, level.leak ?? [-100, -100]);
    gl.uniform2fv(main.loc.windowCenter, level.windowCenter ?? [0, 0]);
    texture(6, false, true);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.R8,
      light.width,
      light.height,
      0,
      gl.RED,
      gl.UNSIGNED_BYTE,
      light.emission
    );
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1i(main.loc.tubes, 6);
    const visibility = new Visibility();
    const stats = { calls: 0, triangles: 0, width: 0, height: 0 };
    function upload(mesh) {
      const vao = keep(gl.createVertexArray(), 'deleteVertexArray');
      gl.bindVertexArray(vao);
      const buf = keep(gl.createBuffer(), 'deleteBuffer');
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        mesh.data.subarray(0, mesh.used),
        mesh.pose ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW
      );
      for (let i = 0; i < 4; i++) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 48, i * 12);
      }
      const index = keep(gl.createBuffer(), 'deleteBuffer');
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
      let offset = 0;
      const batches = [];
      const groups = Array.from(mesh.groups.values());
      const indices = new Uint32Array(groups.reduce((sum, g) => sum + g.indices.length, 0));
      for (const { lo, hi, indices: list } of groups) {
        indices.set(list, offset);
        batches.push({ lo, hi, count: list.length, bytes: offset * 4 });
        offset += list.length;
      }
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
      const dynamic = mesh.pose ? mesh : null;
      return (planes, pose) => {
        gl.bindVertexArray(vao);
        if (dynamic && pose) {
          dynamic.pose(pose);
          gl.bindBuffer(gl.ARRAY_BUFFER, buf);
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, dynamic.data, 0, dynamic.used);
        }
        for (const batch of batches) {
          const { lo, hi } = batch;
          const dx = Math.max(0, lo[0] - visibility.x, visibility.x - hi[0]);
          const dz = Math.max(0, lo[2] - visibility.z, visibility.z - hi[2]);
          batch.near = Math.sqrt(dx * dx + dz * dz);
        }
        // Near solids first, so the depth test can reject hidden fragments.
        batches.sort((a, b) => a.near - b.near);
        for (const { lo, hi, count, bytes, near } of batches) {
          if (
            planes.some(
              ([x, y, z, w]) =>
                x * (x < 0 ? lo : hi)[0] + y * (y < 0 ? lo : hi)[1] + z * (z < 0 ? lo : hi)[2] < w
            )
          )
            continue;
          if (visibility.hidden(lo, hi, near)) continue;
          gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, bytes);
          stats.calls++;
          stats.triangles += count / 3;
        }
      };
    }
    const world = upload(architecture(level, light)),
      shape = level.observer ? upload(level.observer()) : null;
    const sealed = level.closedPassage ? upload(level.closedPassage()) : null;
    const floating = level.floating ? upload(level.floating()) : null;
    const crossing = level.crossingMesh ? upload(level.crossingMesh()) : null;
    const glass = level.glazing ? [false, true].map((open) => upload(level.glazing(open))) : null;
    const props = [false, true].map((changed) => upload(level.dressing(level, light, changed)));
    const target = keep(gl.createFramebuffer(), 'deleteFramebuffer'),
      depth = keep(gl.createRenderbuffer(), 'deleteRenderbuffer');
    const scene = texture(5, false, true);
    gl.useProgram(post.p);
    gl.uniform1i(post.loc.frame, 5);
    let W = 0,
      H = 0,
      lastQuality = -1;
    function resize(quality, percent) {
      const preset = graphics[quality];
      if (lastQuality !== quality && aniso) {
        const max = gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
        materials.forEach((texture, index) => {
          gl.activeTexture(gl.TEXTURE0 + index);
          gl.bindTexture(gl.TEXTURE_2D, texture);
          gl.texParameterf(
            gl.TEXTURE_2D,
            aniso.TEXTURE_MAX_ANISOTROPY_EXT,
            Math.min(max, preset.filter)
          );
        });
        gl.activeTexture(gl.TEXTURE5);
        lastQuality = quality;
      }
      const scale =
        (Math.min(devicePixelRatio || 1, Math.sqrt(preset.pixels / (innerWidth * innerHeight))) *
          percent) /
        100;
      const w = Math.max(2, Math.round(innerWidth * scale)),
        h = Math.max(2, Math.round(innerHeight * scale));
      if (w === W && h === H && resize.quality === quality) return;
      resize.quality = quality;
      canvas.width = W = w;
      canvas.height = H = h;
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.texParameteri(
        gl.TEXTURE_2D,
        gl.TEXTURE_MIN_FILTER,
        quality > 0 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR
      );
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, scene, 0);
      gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, W, H);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
        throw Error('Bildpuffer konnte nicht angelegt werden.');
      gl.viewport(0, 0, W, H);
    }
    function draw(cam, f, s, factor = 1) {
      resize(s.quality, s.scale * factor);
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.clearColor(0.054, 0.045, 0.02, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(main.p);
      gl.enable(gl.DEPTH_TEST);
      const a = main.loc,
        b = post.loc;
      const c = Math.cos(cam.yaw),
        t = Math.sin(cam.yaw),
        h = Math.cos(cam.pitch),
        v = Math.sin(cam.pitch);
      const r = Math.cos(cam.roll),
        u = Math.sin(cam.roll);
      gl.uniform3f(a.eye, cam.x, cam.y, cam.z);
      gl.uniform3f(a.forward, t * h, v, c * h);
      gl.uniform3f(a.right, r * c - u * t * v, u * h, -r * t - u * c * v);
      gl.uniform3f(a.up, -u * c - r * t * v, r * h, u * t - r * c * v);
      const zoom = 1 / Math.tan(cam.fov * 0.5);
      gl.uniform2f(a.project, (zoom * H) / W, zoom);
      const sceneLight = level.lightingState(f.stage);
      gl.uniform4fv(a.hallRange, sceneLight.hall);
      gl.uniform1f(a.hallDim, sceneLight.hallDim);
      if (f.crossing) gl.uniform2f(a.shadowPosition, f.crossing.x, f.crossing.z);
      else gl.uniform2fv(a.shadowPosition, level.observerPosition || [0, 0]);
      gl.uniform4fv(a.spill, sceneLight.spill);
      gl.uniform1f(a.globalPower, sceneLight.power);
      gl.uniform1f(a.quality, s.quality);
      gl.uniform1f(a.upper, f.upper ?? -1);
      gl.uniform1f(a.connectedLine, f.connectedLine ?? -1);
      gl.uniform1f(a.shade, f.shade ?? -1);
      gl.uniform4fv(a.wave, f.wave ?? [0, 0, -10, 0]);
      gl.uniform1f(a.watcher, f.watcher || f.crossing ? 1 : 0);
      gl.uniform1f(a.stage, f.stage);
      if (f.shift) gl.uniform4fv(a.shift, f.shift);
      else gl.uniform4f(a.shift, 0, 0, 0, 0);
      gl.uniform3f(a.collected, +!!f.key, +!!f.tape, +!!f.wound);
      gl.uniform1f(a.flash, f.flash);
      gl.uniform1f(a.failure, f.failure);
      gl.uniform1f(a.exposure, (s.brightness / 100) * (f.exposure ?? 1));
      gl.uniform1f(a.pulse, f.pulse);
      gl.uniform4fv(a.drift, f.drift ?? [0, 0, 0, 0]);
      gl.uniform3fv(a.fault, f.fault);
      gl.uniform3fv(a.taskLight, level.taskLight ?? [-1000, -1000, -1000]);
      // Camera planes in world coordinates. Use the same projection as
      // the shader, including roll, the selected vertical FOV and focus.
      const planes = [];
      const plane = (x, y, z) => planes.push([x, y, z, x * cam.x + y * cam.y + z * cam.z - 0.05]);
      plane(t * h, v, c * h);
      for (const sign of [-1, 1]) {
        const sx = (sign * zoom * H) / W,
          sy = sign * zoom;
        plane(t * h + sx * (r * c - u * t * v), v + sx * u * h, c * h + sx * (-r * t - u * c * v));
        plane(t * h + sy * (-u * c - r * t * v), v + sy * r * h, c * h + sy * (u * t - r * c * v));
      }
      stats.calls = stats.triangles = 1; // fullscreen triangle
      stats.width = W;
      stats.height = H;
      visibility.update(cam, level.walls);
      world(planes);
      if (sealed && (!f.passage || (f.shift && f.shift[3] < 0.999))) sealed(planes);
      props[+sceneLight.changed](planes);
      if (shape && (f.watcher || f.crossing?.apparition))
        shape(planes, f.crossing?.apparition ? f.crossing : { x: 3, z: 54.1 });
      if (f.chair && floating) floating(planes, f.chair);
      if (f.crossing && !f.crossing.apparition && crossing) crossing(planes, f.crossing);
      if (glass) {
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        glass[+(f.stage >= 2)](planes);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }
      gl.bindVertexArray(null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (s.quality > 0) gl.generateMipmap(gl.TEXTURE_2D);
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(post.p);
      gl.uniform1f(b.time, f.clock);
      gl.uniform1f(b.quality, s.quality);
      gl.uniform1f(b.film, s.film / 100);
      gl.uniform1f(b.noiseBurst, f.burst);
      gl.uniform1f(b.fade, f.fade);
      gl.uniform2f(b.size, W, H);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    return { draw, dispose, stats };
  } catch (error) {
    dispose();
    throw error;
  }
}
