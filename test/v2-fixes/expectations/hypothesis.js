'use strict';

const { assertApproxEqual } = require('../../helpers.js');
const { cloneMatrix, requireFunction } = require('../utils.js');

module.exports = [
  {
    id: 'V2-HYP-INSTANCE-ANOVAFTEST',
    title: 'instance anovaftest returns the same value as anovaftes on grouped data',
    area: 'hypothesis',
    milestone: 'M05',
    requiresFacade: true,
    on1x: 'expect-failure',
    failsWith: /TypeError:.*anovaftest is not a function/,
    run(api) {
      requireFunction(api, 'api');
      const groups = [
        [1, 2, 3],
        [4, 5, 6],
      ];
      const inst = api(cloneMatrix(groups));
      requireFunction(inst.anovaftes, 'api(...).anovaftes');
      // Intentionally do not guard inst.anovaftest: its absence is the 1.x defect.
      const expected = inst.anovaftes();
      const actual = inst.anovaftest();
      assertApproxEqual(actual, expected, 1e-12);
    },
  },
];
