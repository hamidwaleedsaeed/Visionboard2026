// The cover: one landscape whose sky follows the time of day.
window.cover = hour => {
  const skies = {
    dawn: ['#8fa3cf', '#e9b7b9', '#fbe3c0', '#fff3d6', 226, '#8b86b5', '#6b6799', '#4a4777'],
    day: ['#8fb7dd', '#c4dbec', '#f3efe2', '#fffaf0', 70, '#93adc6', '#6f8fae', '#4d6b8c'],
    dusk: ['#3d3a72', '#a76f9b', '#f2a48f', '#fbd9a5', 206, '#7a5a8c', '#51447a', '#2f2b55'],
    night: ['#15163a', '#2c2f63', '#5a5790', '#f4ecd2', 84, '#3a3a6e', '#282852', '#17183a'],
  };
  const time = hour < 5 || hour >= 20 ? 'night' : hour < 10 ? 'dawn' : hour < 16 ? 'day' : 'dusk';
  const [top, mid, low, sun, y, far, middle, near] = skies[time];
  const stars = time === 'night' || time === 'dusk' ? Array.from({ length: 46 }, (_, i) => `<circle cx="${(i * i * 131 + i * 397) % 1600}" cy="${(i * i * 53 + i * 29) % 150 + 8}" r="${i % 5 ? 1.1 : 2}" fill="#fff" opacity="${time === 'night' ? .8 : .4}"/>`).join('') : '';
  return `<svg viewBox="0 0 1600 360" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${top}"/><stop offset=".5" stop-color="${mid}"/><stop offset=".82" stop-color="${low}"/></linearGradient><radialGradient id="glow"><stop stop-color="${sun}" stop-opacity=".6"/><stop offset="1" stop-color="${sun}" stop-opacity="0"/></radialGradient></defs>
<rect width="1600" height="360" fill="url(#sky)"/>${stars}
<circle cx="1060" cy="${y}" r="150" fill="url(#glow)"/><circle cx="1060" cy="${y}" r="38" fill="${sun}"/>
<path d="M0 262Q160 178 330 236T680 214T980 244T1290 196T1600 238V360H0z" fill="${far}" opacity=".75"/>
<path d="M0 300Q210 226 440 280T860 268T1240 284T1600 250V360H0z" fill="${middle}"/>
<g fill="${near}"><path d="M486 318V282Q486 256 520 244Q554 256 554 282V318z"/><path d="M518 246V230h4v16zM462 320V226l6-16 6 16V320zM566 320V226l6-16 6 16V320z"/><path d="M0 332Q260 284 540 312T1080 318T1600 300V360H0z"/><path d="M1180 316l22-62 22 62zM1214 318l17-48 17 48zM1262 316l25-72 25 72zM1398 312l19-54 19 54z"/></g></svg>`;
};
