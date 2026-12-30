var vows = require('vows');
var assert = require('assert');
var suite = vows.describe('jStat.rand');

require('../env.js');

suite.addBatch({
  'rand': {
    'topic': function() {
      return jStat;
    },
    'return rand': function(jStat) {
      assert.isTrue(jStat.rand(2) instanceof Array);
    },
    'uses the generator supplied to setRandom': function(jStat) {
      var previous = jStat._random_fn;
      var values = [0.25, 0.5, 0.75];
      try {
        jStat.setRandom(function() {
          return values.shift();
        });
        assert.deepEqual(jStat.rand(1, 3), [[0.25, 0.5, 0.75]]);
      } finally {
        jStat.setRandom(previous);
      }
    },
    'rejects a seed in place of a generator': function(jStat) {
      assert.throws(function() {
        jStat.setRandom(42);
      }, TypeError);
    },
    'rand from empty jStat object': function (jStat) {
      assert.isTrue(jStat().rand(2) instanceof jStat);
    }
  }
});

suite.export(module);
