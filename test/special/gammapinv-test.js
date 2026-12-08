var vows = require('vows');
var assert = require('assert');
var suite = vows.describe('jStat.gammapinv');

require('../env.js');

suite.addBatch({
  'inverse regularized gamma': {
    'recovers small lower-tail quantiles': function() {
      // Invert mpmath.gammainc(a, 0, x, regularized=True) at 90 decimal digits.
      var cases = [
        [1e-100, 1.01, 9.815915168924466e-100],
        [1e-50, 2, 1.414213562373095e-25],
        [1e-15, 7.5, 0.035874989273882288],
        [1e-50, 7.5, 7.696487755779272e-7],
        [1e-100, 15, 1.3838850306695946e-6],
        [1e-100, 100, 3.9507988085400644]
      ];
      cases.forEach(function(test) {
        var actual = jStat.gammapinv(test[0], test[1]);
        assert(Math.abs(actual / test[2] - 1) < 1e-9,
               'p=' + test[0] + ', a=' + test[1] + ': ' + actual);
      });
    },
    'scales the reported gamma and chi-square quantiles': function() {
      var gamma = jStat.gamma.inv(1e-15, 7.5, 0.1);
      var chisquare = jStat.chisquare.inv(1e-15, 15);
      assert(Math.abs(gamma / 0.003587498927388229 - 1) < 1e-9);
      assert(Math.abs(chisquare / 0.07174997854776458 - 1) < 1e-9);
    }
  }
});

suite.export(module);
