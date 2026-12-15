var vows = require('vows');
var assert = require('assert');
var suite = vows.describe('jStat.distribution');

require('../env.js');

suite.addBatch({
  'negbin pdf': {
    'topic': function() {
      return jStat;
    },
    'keeps large negative binomial probabilities finite': function(jStat) {
      assert.epsilon(1e-10, jStat.negbin.pdf(700, 700, 0.5),
                     0.01066027714041385);
      assert.equal(jStat.negbin.pdf(0, 10000, 1), 1);
      assert.equal(jStat.negbin.pdf(700, 700, 0), 0);
    },
    'sums the lower half of a symmetric trial sequence': function(jStat) {
      // The 10000th success occurs in the first 19999 fair trials half the time.
      assert.epsilon(1e-8, jStat.negbin.cdf(9999, 10000, 0.5), 0.5);
    },
    'check pdf calculation': function(jStat) {
      var k = 10; // number of failures
      var r = 5; // threshold number of successes
      var p = 0.25; // probability of a success
      assert(jStat.negbin.pdf(k, r, p), 0.05504866037517786);
    }
  },

  'negbin cdf': {
    'topic': function() {
      return jStat;
    },
    'check pdf calculation': function(jStat) {
      var k = 10; // number of failures
      var r = 5; // threshold number of successes
      var p = 0.25; // probability of a success
      assert(jStat.negbin.cdf(k, r, p), 0.3135140584781766);
    }
  },
});

suite.export(module);
