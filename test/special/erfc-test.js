var vows = require('vows');
var assert = require('assert');
var suite = vows.describe('jStat.erfc');

require('../env.js');

suite.addBatch({
  'complementary error function': {
    'topic': function() { return jStat; },

    // Reference values computed with mpmath at 80 decimal digits.
    'preserves small positive tails': function(jStat) {
      [[6, 2.1519736712498913e-17],
       [10, 2.088487583762545e-45],
       [20, 5.395865611607901e-176]].forEach(function(test) {
        assert.ok(Math.abs(jStat.erfc(test[0]) / test[1] - 1) < 1e-12);
      });
    },

    'handles negative arguments and limits': function(jStat) {
      assert.epsilon(1e-14, jStat.erfc(-1), 1.8427007929497149);
      assert.epsilon(1e-14, jStat.erfc(0), 1);
      assert.strictEqual(jStat.erfc(Infinity), 0);
      assert.strictEqual(jStat.erfc(-Infinity), 2);
      assert.ok(isNaN(jStat.erfc(NaN)));
      [-3, -1, 0, 1, 3].forEach(function(x) {
        assert.epsilon(1e-14, jStat.erf(x) + jStat.erfc(x), 1);
      });
    },

    'inverts small complementary probabilities': function(jStat) {
      assert.epsilon(1e-10, jStat.erfcinv(1e-20), 6.601580622355143);
      assert.epsilon(1e-10, jStat.normal.inv(1e-30, 0, 1), -11.464024688443615);
      [1e-10, 1e-20, 1e-30].forEach(function(p) {
        assert.ok(Math.abs(jStat.erfc(jStat.erfcinv(p)) / p - 1) < 1e-10);
      });
    }
  }
});

suite.export(module);
