var vows = require('vows');
var assert = require('assert');
var suite = vows.describe('jStat');

require('../env.js');

suite.addBatch({
  'differenceOfProportions ': {
    'topic': function() {
      return jStat;
    },
    'finds the one sided difference of proportions': function(jStat) {
      var p = jStat.fn.oneSidedDifferenceOfProportions(.12, 500, .14, 1000);
      assert.isTrue(p > 0.14);
      assert.isTrue(p < 0.15);

      p = jStat.fn.oneSidedDifferenceOfProportions(.5, 134, .51, 101);
      assert.isTrue(p > 0.43);
      assert.isTrue(p < 0.44);
    },
    'accepts zero sample proportions in either group': function(jStat) {
      // Pooled z-test reference probabilities computed with mpmath at 60 digits.
      [[0, 20, .2, 20, 0.03501498101966251],
       [0, 10, 1, 10, 7.744216431044084e-6],
       [0, 30, .1, 70, 0.07248608508684648]].forEach(function(test) {
        [test.slice(0, 4), [test[2], test[3], test[0], test[1]]].forEach(function(args) {
          assert.epsilon(1e-12,
            jStat.fn.twoSidedDifferenceOfProportions.apply(null, args), test[4]);
          assert.epsilon(1e-12,
            jStat.fn.oneSidedDifferenceOfProportions.apply(null, args), test[4] / 2);
        });
      });
    },
    'continues to accept one and reject out-of-range proportions': function(jStat) {
      ['oneSidedDifferenceOfProportions', 'twoSidedDifferenceOfProportions'].forEach(function(name) {
        assert.ok(isFinite(jStat.fn[name](1, 20, .8, 20)));
        [-.01, 1.01].forEach(function(p) {
          assert.throws(function() { jStat.fn[name](p, 20, .2, 20); }, Error);
          assert.throws(function() { jStat.fn[name](.2, 20, p, 20); }, Error);
        });
      });
    },
    'returns NaN for identical endpoint proportions': function(jStat) {
      ['oneSidedDifferenceOfProportions', 'twoSidedDifferenceOfProportions'].forEach(function(name) {
        [0, 1].forEach(function(p) {
          assert.ok(isNaN(jStat.fn[name](p, 20, p, 30)));
        });
      });
    },
    'finds the two sided difference of proportions': function(jStat) {
      var p = jStat.fn.twoSidedDifferenceOfProportions(.12, 500, .14, 1000);
      assert.isTrue(p > 0.28);
      assert.isTrue(p < 0.29);

      p = jStat.fn.twoSidedDifferenceOfProportions(.5, 134, .51, 101);
      assert.isTrue(p > 0.87);
      assert.isTrue(p < 0.88);
    }
  }
});

suite.export(module);
