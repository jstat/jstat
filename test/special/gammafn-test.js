var vows = require('vows');
var assert = require('assert');
var suite = vows.describe('jStat.gammafn');

require('../env.js');

suite.addBatch({
  'gammafn': {
    'topic': function() {
      return jStat;
    },

    // Checked against Mathematica Gamma[a]
    'check gammafn': function(jStat) {
      var tol = 0.000001;
      assert.epsilon(tol, jStat.gammafn(0.00001), 99999.422794);
      assert.epsilon(tol, jStat.gammafn(0.2), 4.590843);
      assert.epsilon(1e-13, jStat.gammafn(0.5), 1.772453850905516);
      assert.epsilon(1e-13, jStat.gammafn(2.9), 1.827355080624036);
      assert.equal(jStat.gammafn(10), 362880);
      assert.equal(jStat.gammafn(171.6243769536076), Infinity);
    }
  }
});

suite.export(module);
