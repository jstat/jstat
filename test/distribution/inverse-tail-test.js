var vows = require('vows');
var assert = require('assert');
require('../env.js');

function assertRelative(actual, expected) {
  assert.ok(Math.abs(actual / expected - 1) < 1e-13, actual + ' vs ' + expected);
}

vows.describe('jStat lower-tail distributions').addBatch({
  'exponential': {
    'preserves tiny probabilities': function() {
      assertRelative(jStat.exponential.inv(1e-17, 2), 5e-18);
      assertRelative(jStat.exponential.cdf(5e-18, 2), 1e-17);
    }
  },
  'weibull': {
    'preserves tiny probabilities for nonunit shape': function() {
      assertRelative(jStat.weibull.inv(1e-16, 1, 0.1), 1.0000000000000005e-160);
      assertRelative(jStat.weibull.cdf(1.0000000000000005e-160, 1, 0.1), 1e-16);
    }
  },
  'kumaraswamy': {
    'preserves tiny probabilities at both power steps': function() {
      assertRelative(jStat.kumaraswamy.inv(1e-16, 5, 5), 0.00045730505192732635);
      assertRelative(jStat.kumaraswamy.cdf(0.00045730505192732635, 5, 5), 1e-16);
    }
  }
}).export(module);
