export function extraRooms(room, point) {
  const liftPad = point(9, 4, 2);
  const lowerIndex = point(3, 1);
  const middleEntry = point(6, 3, 2);
  const upperIndex = point(8, 4, 2);
  const highEntry = point(9, 5, 4);
  const towerPad = point(5, 5, 2);
  const towerPivot = point(9, 5, 2);
  const towerBase = point(0, 0, 0);
  const lowerStair = point(0, 1, 1);
  const middleEntryStair = point(1, 1, 2);
  const middleExitStair = point(0, -1, 2);
  const upperStair = point(-1, -1, 3);
  const towerTop = point(-1, 0, 4);
  const loftHandle = point(7, 3, 2);

  return [
    room([
      '...........',
      '...........',
      '...........',
      '..##.......',
      '.####......',
      '.######....',
      '..###......',
    ], {a: 'upper-span'}, {
      id: 'suspended-shaft',
      title: '悬册井',
      subtitle: '两人共乘升降台，在中层交接灯光',
      hint: '让砚青和白栖各踩一格升降台。一起升到中层后，让白栖踩住羽纹盘，再由砚青登顶。',
      layers: [
        {y: 2, rows: [
          '...........',
          '...........',
          '...........',
          '...........',
          '.......####',
          '.......###.',
        ]},
        {y: 4, rows: [
          '.#.......#.',
          '...........',
          '..........#',
          '......#aa##',
        ]},
      ],
      actors: [{id: 'yan', name: '砚青', ...point(2, 4)}, {id: 'bai', name: '白栖', ...point(2, 5)}],
      lifts: [{id: 'folio-lift', name: '升降台', start: 0, footprint: [point(0, 0), point(1, 0)],
        positions: [point(5, 4), point(5, 4, 2), point(5, 4, 4)]}],
      sources: [{id: 'crown-lamp', kind: 'beam', direction: 'east', pad: 'station-pad', ...point(1, 0, 4)}],
      receivers: [{id: 'upper-span', ...point(9, 0, 4)}],
      pads: [{id: 'station-pad', actor: 'bai', ...liftPad}],
      exits: [{actor: 'yan', ...point(10, 3, 4)}, {actor: 'bai', ...liftPad}],
    }),
    room([
      '.#..........',
      '.###........',
      '.##.........',
      '............',
      '............',
      '............',
      '............',
      '............',
    ], {a: 'index-span'}, {
      id: 'parallax-index',
      title: '双角索引',
      subtitle: '换两个视角，拼接三座错层书台',
      hint: '用「平望」接上下层的石板。到了中层，转镜点亮光桥，再换回「长斜」接上通往顶层的第二道缝。',
      layers: [
        {y: 2, rows: [
          '............',
          '..#....#....',
          '............',
          '......##....',
          '......#a#...',
          '......#.....',
        ]},
        {y: 4, rows: [
          '............',
          '............',
          '............',
          '............',
          '............',
          '.........##.',
          '.........###',
          '..........#.',
        ]},
      ],
      views: [
        {id: 'long-oblique', label: '长斜', xX: 1.10, xZ: -0.55, yX: 0.34, yZ: 0.55, height: 0.72},
        {id: 'level-oblique', label: '平望', xX: 1, xZ: -1, yX: 0.42, yZ: 0.42, height: 0.84},
      ],
      perspectiveLinks: [
        {id: 'lower-index', from: lowerIndex, to: middleEntry, direction: 'east', detents: [1]},
        {id: 'upper-index', from: upperIndex, to: highEntry, direction: 'north', detents: [0]},
      ],
      actors: [{id: 'yan', name: '砚青', ...point(1, 2)}],
      sources: [{id: 'index-lamp', kind: 'beam', direction: 'east', ...point(2, 1, 2)}],
      mirrors: [{id: 'index-mirror', start: 0, control: point(6, 4, 2), ...point(7, 1, 2)}],
      receivers: [{id: 'index-span', ...point(7, 3, 2)}],
      exits: [{actor: 'yan', ...point(10, 6, 4)}],
    }),
    room([
      '..............',
      '..............',
      '..............',
      '..............',
      '..#...........',
      '.##...........',
      '.##...........',
      '.#............',
    ], {a: 'intake', b: 'catalog'}, {
      id: 'archive-of-return',
      title: '回光总档',
      subtitle: '让两面镜轮流点亮交接桥和归档桥',
      hint: '转镜甲，让光经过镜乙照亮中层。砚青过桥站上石台后，转镜乙把光送回西侧，两位就能在顶层会合。',
      layers: [
        {y: 2, rows: [
          '..............',
          '..............',
          '#.....#...#...',
          '......####....',
          '.......###....',
          '#..####.##....',
          '..####aa##....',
          '...##.........',
        ]},
        {y: 4, rows: [
          '..............',
          '..............',
          '............##',
          '.........#bb##',
          '.........#..##',
          '........##....',
        ]},
      ],
      actors: [{id: 'yan', name: '砚青', ...point(1, 6)}, {id: 'bai', name: '白栖', ...point(9, 5, 4)}],
      stairs: [
        {id: 'intake-rise', from: point(2, 5), to: point(3, 5, 2), direction: 'east'},
        {id: 'catalog-rise', from: point(8, 3, 2), to: point(9, 3, 4), direction: 'east'},
      ],
      sources: [{id: 'archive-lamp', kind: 'beam', direction: 'east', ...point(0, 5, 2)}],
      mirrors: [
        {id: 'arrival-mirror', name: '镜甲', start: 1, control: point(5, 5, 2), ...point(6, 5, 2)},
        {id: 'dispatch-mirror', name: '镜乙', start: 0, control: point(6, 3, 2), ...point(6, 2, 2)},
      ],
      receivers: [{id: 'intake', ...point(10, 2, 2)}, {id: 'catalog', ...point(0, 2, 2)}],
      exits: [{actor: 'yan', ...point(13, 3, 4)}, {actor: 'bai', ...point(13, 4, 4)}],
    }),
    room([
      '................',
      '................',
      '#..#............',
      '.##.............',
      '.###............',
      '.###............',
      '.###aa..........',
      '.###............',
      '................',
    ], {a: 'lower-passage', b: 'vault-passage'}, {
      id: 'rotating-vault',
      title: '回转藏塔',
      subtitle: '转动整座藏塔，沿塔内楼梯接上三处码头',
      hint: '先转底层镜，两人一起升到下层码头。白栖站上羽纹盘。砚青登塔，将塔转到中层镜台，点亮出口光桥，再转一次，从塔内楼梯上到顶层。',
      layers: [
        {y: 2, rows: [
          '................',
          '................',
          '................',
          '................',
          '....###.........',
          '....###.........',
          '....##..........',
          '....####........',
        ]},
        {y: 4, rows: [
          '................',
          '................',
          '............##..',
          '............###.',
          '............##..',
          '............##..',
        ]},
        {y: 6, rows: [
          '................',
          '................',
          '................',
          '................',
          '...............#',
          '............#bb#',
          '............#...',
        ]},
      ],
      actors: [{id: 'yan', name: '砚青', ...point(1, 6)}, {id: 'bai', name: '白栖', ...point(1, 7)}],
      lifts: [
        {id: 'tower-lift', name: '藏塔升降台', start: 0, footprint: [point(0, 0), point(1, 0)],
          positions: [point(6, 6), point(6, 6, 2)]},
        {id: 'tower-rotor', name: '回转藏塔', label: '旋转藏塔', motion: 'tower', start: 0,
          pivot: towerPivot, positions: [towerPivot, towerPivot, towerPivot], angles: [0, 90, 180],
          footprint: [
            point(-2, 0), point(-1, 0), towerBase, lowerStair,
            middleEntryStair, point(1, 0, 2), point(0, 0, 2), middleExitStair, point(0, -2, 2),
            upperStair, point(0, 0, 4), towerTop, point(-2, 0, 4),
          ],
          controlsLocal: [point(-1, 0), middleExitStair, towerTop],
          stairs: [
            {id: 'tower-lower-first', from: towerBase, to: lowerStair, direction: 'south'},
            {id: 'tower-lower-second', from: lowerStair, to: middleEntryStair, direction: 'east'},
            {id: 'tower-upper-first', from: middleExitStair, to: upperStair, direction: 'west'},
            {id: 'tower-upper-second', from: upperStair, to: towerTop, direction: 'south'},
          ]},
      ],
      sources: [
        {id: 'foyer-lamp', kind: 'beam', direction: 'east', ...point(0, 2)},
        {id: 'vault-lamp', kind: 'beam', direction: 'west', pad: 'tower-pad', ...point(15, 2, 4)},
      ],
      mirrors: [
        {id: 'bridge-mirror', name: '入口镜', start: 0, control: point(2, 4), ...point(3, 2)},
        {id: 'vault-mirror', name: '藏塔镜', start: 1, control: point(13, 2, 4), ...point(14, 2, 4)},
      ],
      receivers: [{id: 'lower-passage', ...point(3, 4)}, {id: 'vault-passage', ...point(14, 5, 4)}],
      pads: [{id: 'tower-pad', actor: 'bai', ...towerPad}],
      exits: [{actor: 'yan', ...point(15, 5, 6)}, {actor: 'bai', ...towerPad}],
    }),
    room([
      '..............',
      '..............',
      '..##..........',
      '.###..........',
      '.###..........',
      '.###..........',
      '.###..........',
      '..##..........',
    ], {}, {
      id: 'geared-lofts',
      title: '齿轮升阁',
      subtitle: '转动石台旁的齿轮，让两座书阁轮流升降',
      hint: '先升起引册阁，再放下它接同伴。归架阁一开始在顶层，先转齿轮放下来，才能让同伴搭上去。',
      layers: [
        {y: 2, rows: [
          '..............',
          '..............',
          '......##......',
          '......##......',
          '......##......',
          '......##......',
          '......##......',
        ]},
        {y: 4, rows: [
          '..............',
          '..............',
          '..........##..',
          '..........###.',
          '..........####',
          '..........###.',
          '...........#..',
        ]},
      ],
      actors: [{id: 'yan', name: '砚青', ...point(1, 4)}, {id: 'bai', name: '白栖', ...point(1, 6)}],
      lifts: [
        {id: 'intake-gear', name: '引册阁', label: '转动引册齿轮', motion: 'gear', start: 0,
          controls: [point(3, 5), point(6, 4, 2)], footprint: [point(0, 0), point(1, 0)],
          positions: [point(4, 4), point(4, 4, 2)]},
        {id: 'loft-gear', name: '归架阁', label: '转动归架齿轮', motion: 'gear', start: 0,
          controls: [loftHandle, point(10, 4, 4)], footprint: [point(0, 0), point(1, 0), point(1, 1)],
          positions: [point(8, 4, 4), point(8, 4, 2)]},
      ],
      exits: [{actor: 'yan', ...point(12, 4, 4)}, {actor: 'bai', ...loftHandle}],
    }),
  ];
}
