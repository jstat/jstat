var vows = require('vows');
var assert = require('assert');
var suite = vows.describe('jStat.jacobi');

require('../env.js');

function checkResidual(a) {
  var result = jStat.jacobi(a);
  var vectors = result[0];
  var values = result[1];
  var transformed = jStat.multiply(jStat.multiply(jStat.transpose(vectors), a), vectors);
  for (var i = 0; i < a.length; i++) {
    for (var j = 0; j < a.length; j++) {
      assert.ok(Math.abs(transformed[i][j] - (i === j ? values[i] : 0)) <= 0.001001);
    }
  }
}

suite.addBatch({
  'convergence': {
    'includes residuals in the first row and column': function() {
      checkResidual([[300, 350 / 3, 650 / 3],
                     [350 / 3, 275 / 3, 175 / 3],
                     [650 / 3, 175 / 3, 225]]);
      checkResidual([[4, 1, 1, 1], [1, 3, 0, 0], [1, 0, 2, 0], [1, 0, 0, 1]]);
    },
    'preserves diagonal and negative off-diagonal cases': function() {
      checkResidual([[3, 0, 0], [0, 2, 0], [0, 0, 1]]);
      checkResidual([[2, -1, 0], [-1, 2, 0], [0, 0, 4]]);
    },
    'PCA eigenvalues match the covariance spectrum from issue 288': function() {
      var data = [[40, 50, 60], [50, 70, 60], [80, 70, 90], [50, 60, 80]];
      var actual = jStat.PCA(jStat.transpose(data))[1];
      // Covariance eigenvalues independently calculated with mpmath at 50 digits.
      var expected = [520.09926589083094, 78.10455398035168, 18.46284679548405];
      for (var i = 0; i < expected.length; i++) {
        assert.ok(Math.abs(actual[i] - expected[i]) < 1e-6);
      }
    }
  }
});

suite.export(module);
